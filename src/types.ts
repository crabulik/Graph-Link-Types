export interface ObsidianRenderer {
    px: {
        stage: {
            sortableChildren: boolean;
            addChild: (child: any) => void;
            removeChild: (child: any) => void;
            children: any[];
        };
    };
    links: any[];
    nodes?: ObsidianNode[];
    nodeScale: number;
    panX: number;
    panY: number;
    scale: number;
}

export interface ObsidianNode {
    id: string;
    text: any;
    [key: string]: any;
}

export interface ObsidianLink {
    source: ObsidianNode & {
        x: number;
        y: number;
        weight: number;
    };
    target: ObsidianNode & {
        x: number;
        y: number;
        weight: number;
    };
}

// Define the enum outside the class
export enum DataviewLinkType {
    WikiLink,
    MarkdownLink,
    String,
    Array,
    Other
}

// Define a numeric enum for link statuses
export enum LinkPair {
    None,
    First,
    Second,
}

export interface GltLink {
    obsidianLink: ObsidianLink;
    metadataLabel: string | null;
    pairStatus: LinkPair;
    pixiText: any | null;
    pixiGraphics: any | null;
}

export interface GltLegendGraphic {
    color: number;
    legendText: any;
    legendGraphics: any;
    nUsing: number;
}
