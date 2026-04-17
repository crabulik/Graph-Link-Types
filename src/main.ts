import { Plugin, Notice , App, PluginSettingTab, Setting} from 'obsidian';
import { getAPI } from 'obsidian-dataview';
import { ObsidianRenderer, ObsidianLink, ObsidianNode } from './types';
import { LinkManager } from './linkManager';

export interface GraphLinkTypesPluginSettings {
    tagColors: boolean;
    tagNames: boolean;
    tagLegend: boolean;
}

const DEFAULT_SETTINGS: GraphLinkTypesPluginSettings = {
    tagColors: false, // By default, the feature is enabled
    tagNames: true,
    tagLegend: true,
};

class GraphLinkTypesSettingTab extends PluginSettingTab {
    plugin: GraphLinkTypesPlugin;

    constructor(app: App, plugin: GraphLinkTypesPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const {containerEl} = this;
        containerEl.empty();
    
        new Setting(containerEl)
            .setName('Type Names')
            .setDesc('Toggle to enable or disable link type names in the graph view.')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.tagNames)
                .onChange(async (value) => {
                    this.plugin.settings.tagNames = value;
                    await this.plugin.saveSettings();
                    this.plugin.startUpdateLoop();
                }));
    
        new Setting(containerEl)
            .setName('Type Colors')
            .setDesc('Toggle to enable or disable link type colors in the graph view.')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.tagColors)
                .onChange(async (value) => {
                    this.plugin.settings.tagColors = value;
                    await this.plugin.saveSettings();
                    this.plugin.startUpdateLoop();
                }));
    
        // Define the nested setting for the legend
        new Setting(containerEl)
            .setName('Show Legend')
            .setDesc('Toggle to show or hide the legend for link type colors in the graph view.')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.tagLegend)
                .onChange(async (value) => {
                    this.plugin.settings.tagLegend = value;
                    await this.plugin.saveSettings();
                    this.plugin.startUpdateLoop();
                }));
    }
}


export default class GraphLinkTypesPlugin extends Plugin {
    
    settings!: GraphLinkTypesPluginSettings;
    api = getAPI();
    currentRenderer: ObsidianRenderer | null = null;
    animationFrameId: number | null = null;
    updateTick = 0;
    linkManager = new LinkManager();
    indexReady = false;

    // Lifecycle method called when the plugin is loaded
    async onload(): Promise<void> {
        
        await this.loadSettings();
        this.addSettingTab(new GraphLinkTypesSettingTab(this.app, this));

        // Check if the Dataview API is available
        if (!this.api) {
            console.error("Dataview plugin is not available.");
            new Notice("Data plugin is not available.");
            return;
        }

        // Handle layout changes
        this.registerEvent(this.app.workspace.on('layout-change', () => {
            this.handleLayoutChange();
        }));

        // @ts-ignore
        this.registerEvent(this.app.metadataCache.on("dataview:index-ready", () => {
            this.indexReady = true;
        }));

        // @ts-ignore
        this.registerEvent(this.app.metadataCache.on("dataview:metadata-change", () => {
            if (this.indexReady) {
                this.handleLayoutChange();
            }
        }));

        void this.handleLayoutChange();

    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    private getPreferredNodeLabel(nodeId: string): string | null {
        const page: any = this.api?.page(nodeId);
        if (!page) {
            return null;
        }

        const graphLabel = page.graph_label;
        if (typeof graphLabel === 'string' && graphLabel.trim().length > 0) {
            return graphLabel.trim();
        }

        return null;
    }

    private updateNodeLabel(node: ObsidianNode | undefined): void {
        if (!node?.text || typeof node.text !== 'object') {
            return;
        }

        if (typeof node.text.__gltOriginalText !== 'string' && typeof node.text.text === 'string') {
            node.text.__gltOriginalText = node.text.text;
        }

        const preferredLabel = this.getPreferredNodeLabel(node.id);
        const fallbackLabel = typeof node.text.__gltOriginalText === 'string' ? node.text.__gltOriginalText : node.text.text;
        const nextLabel = preferredLabel ?? fallbackLabel;

        if (typeof nextLabel === 'string' && node.text.text !== nextLabel) {
            node.text.text = nextLabel;
        }
    }

    private getRendererNodes(renderer: ObsidianRenderer): ObsidianNode[] {
        const candidates = [
            renderer.nodes,
            (renderer as any).data?.nodes,
            (renderer as any).engine?.nodes,
            (renderer as any).worker?.nodes,
            (renderer as any).simulator?.nodes,
        ];

        for (const candidate of candidates) {
            if (Array.isArray(candidate)) {
                return candidate as ObsidianNode[];
            }
        }

        const dedupedNodes = new Map<string, ObsidianNode>();
        renderer.links.forEach((link: ObsidianLink) => {
            if (link.source?.id && !dedupedNodes.has(link.source.id)) {
                dedupedNodes.set(link.source.id, link.source);
            }
            if (link.target?.id && !dedupedNodes.has(link.target.id)) {
                dedupedNodes.set(link.target.id, link.target);
            }
        });

        return Array.from(dedupedNodes.values());
    }

    // Find the first valid graph renderer in the workspace
    findRenderer(): ObsidianRenderer | null {
        let graphLeaves = this.app.workspace.getLeavesOfType('graph');
        for (const leaf of graphLeaves) {
            // @ts-ignore
            const renderer = leaf.view.renderer;
            if (this.isObsidianRenderer(renderer)) {
                return renderer;
            }
        }

        graphLeaves = this.app.workspace.getLeavesOfType('localgraph');
        for (const leaf of graphLeaves) {
            // @ts-ignore
            const renderer = leaf.view.renderer;
            if (this.isObsidianRenderer(renderer)) {
                return renderer;
            }
        }
        return null;
    }
    
    async handleLayoutChange() {
        // Cancel the animation frame on layout change
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        await this.waitForRenderer();
        this.checkAndUpdateRenderer();
    }

    checkAndUpdateRenderer() {
        const newRenderer = this.findRenderer();
        if (!newRenderer) {
            this.currentRenderer = null;
            return;
        }
        newRenderer.px.stage.sortableChildren = true;
        this.currentRenderer = newRenderer;
        this.startUpdateLoop();
    }

    
    waitForRenderer(): Promise<void> {
        return new Promise((resolve) => {
            const checkInterval = 500; // Interval in milliseconds to check for the renderer

            const intervalId = setInterval(() => {
                const renderer = this.findRenderer();
                if (renderer) {
                    clearInterval(intervalId);
                    resolve();
                }
            }, checkInterval);
        });
    }

    // Function to start the update loop for rendering.
    startUpdateLoop(verbosity: number = 0): void {
        if (!this.currentRenderer) {
            if (verbosity > 0) {
                new Notice('No valid graph renderer found.');
            }
            return;
        }
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        const renderer : ObsidianRenderer = this.currentRenderer;
        this.updateTick = 0;
        // Remove existing text from the graph.
        this.linkManager.destroyMap(renderer);

        // Call the function to update positions in the next animation frame.
        this.animationFrameId = requestAnimationFrame(this.updatePositions.bind(this));
    }


    // Function to continuously update the positions of text objects.
    updatePositions(): void {

        // Find the graph renderer in the workspace.
        if (!this.currentRenderer) {
            return;
        }

        const renderer: ObsidianRenderer = this.currentRenderer;
        const rendererNodes = this.getRendererNodes(renderer);

        this.updateTick += 1;
        const updateMap = this.updateTick === 1 || this.updateTick % 10 === 0;

        if (updateMap) {
            // Update link manager with the current frame's links.
            this.linkManager.removeLinks(renderer, renderer.links);
        }

        rendererNodes.forEach((node) => {
            this.updateNodeLabel(node);
        });
        
        // For each link in the graph, update the position of its text.
        renderer.links.forEach((link: ObsidianLink) => {
            if (updateMap) {
                const key = this.linkManager.generateKey(link.source.id, link.target.id);
                if (!this.linkManager.linksMap.has(key)) {
                    this.linkManager.addLink(renderer, link, this.settings.tagColors, this.settings.tagLegend);
                }
            }
            this.linkManager.updateLinkText(renderer, link, this.settings.tagNames);
            if (this.settings.tagColors) {
                this.linkManager.updateLinkGraphics(renderer, link);
            }
        });

        // Continue updating positions in the next animation frame.
        this.animationFrameId = requestAnimationFrame(this.updatePositions.bind(this));
    }

    private isObsidianRenderer(renderer: any): renderer is ObsidianRenderer {
        return renderer 
            && renderer.px 
            && renderer.px.stage 
            && typeof renderer.panX === 'number'
            && typeof renderer.panY === 'number'
            && typeof renderer.scale === 'number'
            && typeof renderer.nodeScale === 'number'
            && typeof renderer.px.stage.addChild === 'function' 
            && typeof renderer.px.stage.removeChild === 'function'
            && Array.isArray(renderer.links);
    }

}
