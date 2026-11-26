declare module '@/components/react-bits/backgrounds/Grainient' {
  import React from 'react';
  export interface GrainientProps {
    colors?: string[];
    angle?: number;
    flow?: number;
    silk?: number;
    grainAmount?: number;
    type?: 'linear' | 'radial';
    bands?: number;
    softness?: number;
    scale?: number;
    speed?: number;
    grainSize?: number;
    grainAnimated?: boolean;
    contrast?: number;
    saturation?: number;
    variation?: number;
    interactive?: boolean;
    stir?: number;
    clickSwirl?: boolean;
    intro?: boolean;
    lightMode?: boolean;
    className?: string;
    style?: React.CSSProperties;
    dpr?: number;
    [key: string]: any;
  }
  const Grainient: React.FC<GrainientProps>;
  export default Grainient;
}

declare module '@/components/Grainient' {
  export * from '@/components/react-bits/backgrounds/Grainient';
  import Grainient from '@/components/react-bits/backgrounds/Grainient';
  export default Grainient;
}

declare module '@/components/react-bits/cursor/SwarmCursor' {
  import React from 'react';
  export interface SwarmCursorProps {
    count?: number;
    size?: number;
    shape?: 'dot' | 'square' | 'streak';
    color?: string;
    accentColor?: string;
    spread?: number;
    speed?: number;
    swirl?: number;
    tail?: number;
    trail?: number;
    wander?: number;
    depth?: number;
    targets?: string;
    idle?: 'roam' | 'rest';
    clickEffect?: 'burst' | 'pulse' | 'none';
    hideCursor?: boolean;
    intro?: boolean;
    enabled?: boolean;
    lightMode?: boolean;
    dpr?: number;
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const SwarmCursor: React.FC<SwarmCursorProps>;
  export default SwarmCursor;
}

declare module '@/components/SwarmCursor' {
  export * from '@/components/react-bits/cursor/SwarmCursor';
  import SwarmCursor from '@/components/react-bits/cursor/SwarmCursor';
  export default SwarmCursor;
}

declare module '@/components/react-bits/cards/ReflectiveCard' {
  import React from 'react';
  export interface ReflectiveCardProps {
    name?: string;
    role?: string;
    badge?: string;
    status?: string;
    statusColor?: string;
    idLabel?: string;
    idValue?: string;
    children?: React.ReactNode;
    theme?: 'dark' | 'light';
    videoSrc?: string;
    webcam?: boolean;
    onWebcamError?: (error: Error) => void;
    tint?: string;
    metalness?: number;
    roughness?: number;
    blurStrength?: number;
    grayscale?: number;
    warp?: number;
    warpScale?: number;
    shine?: number;
    bevel?: number;
    glare?: number;
    enableTilt?: boolean;
    tiltStrength?: number;
    intro?: boolean;
    width?: number | string;
    height?: number | string;
    radius?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const ReflectiveCard: React.FC<ReflectiveCardProps>;
  export default ReflectiveCard;
}

declare module '@/components/ReflectiveCard' {
  export * from '@/components/react-bits/cards/ReflectiveCard';
  import ReflectiveCard from '@/components/react-bits/cards/ReflectiveCard';
  export default ReflectiveCard;
}

declare module '@/components/react-bits/cards/SpotlightCard' {
  import React from 'react';
  export interface SpotlightCardProps {
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    spotlightColor?: string;
    intensity?: number;
    spotlightSize?: number;
    softness?: number;
    shape?: 'circle' | 'beam';
    borderGlow?: number;
    proximity?: number;
    smoothing?: number;
    ambient?: boolean;
    flare?: boolean;
    grain?: number;
    theme?: 'dark' | 'light';
    [key: string]: any;
  }
  const SpotlightCard: React.FC<SpotlightCardProps>;
  export default SpotlightCard;
}

declare module '@/components/react-bits/text/TextLoop' {
  import React from 'react';
  export interface TextLoopProps {
    text?: string;
    shape?: 'wave' | 'circle' | 'infinity' | 'arch' | 'line';
    path?: string;
    speed?: number;
    direction?: 'forward' | 'backward';
    separator?: string;
    curviness?: number;
    tilt?: number;
    fontSize?: number;
    fontWeight?: number | string;
    letterSpacing?: number;
    uppercase?: boolean;
    color?: string;
    ribbon?: boolean;
    ribbonColor?: string;
    ribbonWidth?: number;
    crossTape?: string;
    crossText?: string;
    crossColor?: string;
    cross?: boolean;
    edgeFade?: number;
    interactive?: boolean;
    scrollBoost?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const TextLoop: React.FC<TextLoopProps>;
  export default TextLoop;
}

declare module '@/components/react-bits/text/DecryptedText' {
  import React from 'react';
  export interface DecryptedTextProps {
    text: string;
    speed?: number;
    maxIterations?: number;
    sequential?: boolean;
    revealDirection?: 'start' | 'end' | 'center';
    useOriginalCharsOnly?: boolean;
    characters?: string;
    className?: string;
    parentClassName?: string;
    encryptedClassName?: string;
    animateOn?: 'hover' | 'click' | 'view' | 'inViewHover';
    clickMode?: 'once' | 'toggle';
    effect?: 'scramble' | 'fade' | 'flip';
    scrambleColor?: string;
    loop?: boolean;
    loopDelay?: number;
    hoverRadius?: number;
    [key: string]: any;
  }
  const DecryptedText: React.FC<DecryptedTextProps>;
  export default DecryptedText;
}

declare module '@/components/DecryptedText' {
  export * from '@/components/react-bits/text/DecryptedText';
  import DecryptedText from '@/components/react-bits/text/DecryptedText';
  export default DecryptedText;
}

declare module '@/components/RotatingText' {
  import React from 'react';
  export interface RotatingTextProps {
    texts: string[];
    effect?: 'slide' | 'flip' | 'blur';
    direction?: 'up' | 'down';
    highlight?: boolean;
    highlightColor?: string;
    staggerFrom?: 'first' | 'last' | 'center' | 'random' | number;
    staggerDuration?: number;
    splitLevelClassName?: string;
    elementLevelClassName?: string;
    mainClassName?: string;
    splitBy?: 'characters' | 'words' | 'lines' | string;
    rotationInterval?: number;
    blur?: number;
    auto?: boolean;
    loop?: boolean;
    pauseOnHover?: boolean;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const RotatingText: React.ForwardRefExoticComponent<RotatingTextProps & React.RefAttributes<any>>;
  export default RotatingText;
}

declare module '@/components/MagicBento' {
  import React from 'react';
  export interface MagicBentoItem {
    id?: string | number;
    title?: React.ReactNode;
    description?: React.ReactNode;
    icon?: React.ReactNode;
    label?: React.ReactNode;
    content?: React.ReactNode;
    children?: React.ReactNode;
    visual?: string | React.ReactNode;
    image?: string;
    colSpan?: number;
    rowSpan?: number;
    minimized?: boolean;
    className?: string;
    cellProps?: React.HTMLAttributes<HTMLDivElement>;
    href?: string;
    target?: string;
    rel?: string;
    onClick?: (event: React.MouseEvent) => void;
    [key: string]: any;
  }
  export interface MagicBentoProps {
    items?: MagicBentoItem[];
    columns?: number;
    rowHeight?: number;
    gap?: number;
    radius?: number;
    theme?: 'dark' | 'light';
    glowColor?: string;
    textAutoHide?: boolean;
    enableBorderGlow?: boolean;
    enableSpotlight?: boolean;
    spotlightRadius?: number;
    enableStars?: boolean;
    particleCount?: number;
    enableTilt?: boolean;
    enableMagnetism?: boolean;
    clickEffect?: boolean;
    intro?: boolean;
    disableAnimations?: boolean;
    autoRows?: boolean;
    useTailwindGrid?: boolean;
    surfaceMode?: 'solid' | 'glass';
    selectable?: boolean;
    onItemClick?: (item: MagicBentoItem, index: number) => void;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const MagicBento: React.FC<MagicBentoProps>;
  export default MagicBento;
}

declare module '@/components/PlasmaWave' {
  import React from 'react';
  export interface PlasmaWaveProps {
    colors?: string[];
    speed?: number;
    bend1?: number;
    bend2?: number;
    thickness?: number;
    glow?: number;
    core?: number;
    mouseInteraction?: boolean;
    speed1?: number;
    speed2?: number;
    dir2?: number;
    focalLength?: number;
    rotationDeg?: number;
    brightness?: number;
    grain?: number;
    fade?: number;
    opacity?: number;
    quality?: number;
    intro?: boolean;
    lightMode?: boolean;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const PlasmaWave: React.FC<PlasmaWaveProps>;
  export default PlasmaWave;
}

declare module '@/components/Folder' {
  import React from 'react';
  export interface FolderItem {
    title?: string;
    description?: string;
    content?: React.ReactNode;
    image?: string;
    [key: string]: any;
  }
  export interface FolderProps {
    items?: FolderItem[] | any[];
    label?: string;
    mode?: 'flap' | 'book';
    variant?: 'solid' | 'glass';
    color?: string;
    paperColor?: string;
    tabPosition?: 'left' | 'center' | 'right';
    layout?: 'spread' | 'row' | 'stack';
    size?: number;
    openOn?: 'click' | 'hover';
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    onItemClick?: (item: any, index: number) => void;
    onItemDrop?: (item: any, index: number, returned: boolean) => void;
    draggable?: boolean;
    zoomOnClick?: boolean;
    peek?: boolean;
    intro?: boolean;
    tilt?: number;
    bounce?: number;
    speed?: number;
    frost?: number;
    closeOnOutsideClick?: boolean;
    theme?: 'dark' | 'light';
    className?: string;
    style?: React.CSSProperties;
    children?: React.ReactNode;
    [key: string]: any;
  }
  const Folder: React.FC<FolderProps>;
  export default Folder;
}

declare module '@/components/Particles' {
  import React from 'react';
  export interface ParticlesProps {
    particleColors?: string[];
    particleCount?: number;
    particleSpread?: number;
    speed?: number;
    particleBaseSize?: number;
    glow?: number;
    twinkle?: number;
    moveParticlesOnHover?: boolean;
    hoverEffect?: 'parallax' | 'repel' | 'attract';
    sizeRandomness?: number;
    shape?: 'circle' | 'square' | 'ring' | 'sparkle';
    depthOfField?: number;
    connections?: boolean;
    connectionDistance?: number;
    particleHoverFactor?: number;
    hoverRadius?: number;
    drift?: 'none' | 'up' | 'down' | 'forward';
    driftSpeed?: number;
    alphaParticles?: boolean;
    disableRotation?: boolean;
    cameraDistance?: number;
    variation?: number;
    opacity?: number;
    clickBurst?: boolean;
    intro?: boolean;
    lightMode?: boolean;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const Particles: React.FC<ParticlesProps>;
  export default Particles;
}

declare module '@/components/CircularGallery' {
  import React from 'react';
  export interface CircularGalleryItem {
    image: string;
    text?: string;
    description?: string;
    [key: string]: any;
  }
  export interface CircularGalleryProps {
    items?: CircularGalleryItem[];
    bend?: number;
    textColor?: string;
    borderRadius?: number;
    font?: string;
    fontUrl?: string;
    scrollSpeed?: number;
    scrollEase?: number;
    itemSize?: number;
    itemAspect?: number;
    gap?: number;
    wave?: number;
    fadeEdges?: number;
    shadow?: number;
    grayscale?: boolean;
    showTitles?: boolean;
    snap?: boolean;
    autoScroll?: number;
    openOnClick?: boolean;
    intro?: boolean;
    onItemClick?: (item: any, index: number) => void;
    onActiveChange?: (index: number) => void;
    dpr?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const CircularGallery: React.FC<CircularGalleryProps>;
  export default CircularGallery;
}

declare module '@/components/StrokeText' {
  import React from 'react';
  export interface StrokeTextProps {
    text?: string;
    strokeColor?: string;
    fillColor?: string;
    strokeWidth?: number;
    drawDuration?: number;
    fillDelay?: number;
    stagger?: number;
    ease?: string;
    trigger?: 'mount' | 'scroll' | 'hover';
    fillMode?: 'wipe' | 'fade' | 'none';
    wipeFrom?: 'left' | 'right' | 'top' | 'bottom';
    fontSize?: number;
    fontWeight?: number | string;
    fontFamily?: string;
    letterSpacing?: number;
    reverse?: boolean;
    strokeStyle?: 'solid' | 'dashed' | 'dotted';
    dashLength?: number;
    marching?: boolean;
    hoverRedraw?: boolean;
    shadow?: boolean;
    shadowColor?: string;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const StrokeText: React.FC<StrokeTextProps>;
  export default StrokeText;
}

declare module '@/components/MagicRings' {
  import React from 'react';
  export interface MagicRingsProps {
    color?: string;
    colorTwo?: string;
    ringCount?: number;
    motion?: 'pulse' | 'wave' | 'spin' | 'float' | 'ripple' | 'orbit';
    speed?: number;
    lineThickness?: number;
    glow?: number;
    baseRadius?: number;
    radiusStep?: number;
    expansion?: number;
    taper?: number;
    rotation?: number;
    spin?: number;
    tilt?: number;
    dispersion?: number;
    grain?: number;
    opacity?: number;
    followMouse?: boolean;
    mouseInfluence?: number;
    hoverScale?: number;
    hoverIntensity?: number;
    parallax?: number;
    clickBurst?: boolean;
    intro?: boolean;
    theme?: 'dark' | 'light';
    maxDevicePixelRatio?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const MagicRings: React.FC<MagicRingsProps>;
  export default MagicRings;
}

declare module '@/components/BorderGlow' {
  import React from 'react';
  export interface BorderGlowProps {
    children?: React.ReactNode;
    className?: string;
    edgeSensitivity?: number;
    glowColor?: string;
    backgroundColor?: string;
    borderRadius?: number;
    glowRadius?: number;
    glowIntensity?: number;
    coneSpread?: number;
    animated?: boolean;
    colors?: string[];
    fillOpacity?: number;
    [key: string]: any;
  }
  const BorderGlow: React.FC<BorderGlowProps>;
  export default BorderGlow;
}

declare module '@/components/Prism' {
  import React from 'react';
  export interface PrismProps {
    animationType?: 'rotate' | 'hover' | '3drotate' | 'rotate3d' | '3dhover';
    timeScale?: number;
    height?: number;
    baseWidth?: number;
    scale?: number;
    hueShift?: number;
    colorFrequency?: number;
    glow?: number;
    colors?: string[];
    saturation?: number;
    noise?: number;
    interactive?: boolean;
    hoverStrength?: number;
    inertia?: number;
    intro?: boolean;
    resolution?: number;
    lightMode?: boolean;
    offset?: { x?: number; y?: number };
    dpr?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const Prism: React.FC<PrismProps>;
  export default Prism;
}

declare module '@/components/FallingText' {
  import React from 'react';
  export interface FallingTextProps {
    text?: string;
    highlightWords?: string[];
    highlightClass?: string;
    trigger?: 'auto' | 'scroll' | 'hover' | 'click';
    variant?: 'text' | 'tile';
    split?: 'words' | 'characters';
    gravity?: number;
    bounciness?: number;
    scatter?: number;
    stagger?: number;
    order?: 'random' | 'natural' | 'reverse';
    draggable?: boolean;
    mouseConstraintStiffness?: number;
    cursorPush?: number;
    restoreDelay?: number;
    fontSize?: string | number;
    accentColor?: string;
    theme?: 'dark' | 'light';
    backgroundColor?: string;
    wireframes?: boolean;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const FallingText: React.FC<FallingTextProps>;
  export default FallingText;
}

declare module '@/components/Dock' {
  import React from 'react';
  export interface DockMenuRow {
    label?: React.ReactNode;
    icon?: React.ReactNode;
    shortcut?: string;
    checked?: boolean;
    disabled?: boolean;
    separator?: boolean;
    items?: DockMenuRow[];
    onClick?: () => void;
  }
  export interface DockItem {
    icon?: React.ReactNode;
    label?: string;
    active?: boolean;
    badge?: number | string | boolean;
    separator?: boolean;
    className?: string;
    menu?: DockMenuRow[];
    onClick?: () => void;
  }
  export interface DockProps {
    items?: DockItem[];
    position?: 'bottom' | 'top' | 'left' | 'right';
    theme?: 'dark' | 'light';
    baseItemSize?: number;
    magnification?: number;
    distance?: number;
    panelHeight?: number;
    gap?: number;
    roundness?: number;
    spring?: { mass?: number; stiffness?: number; damping?: number };
    bounce?: boolean;
    autoHide?: boolean;
    tiles?: boolean;
    showLabels?: boolean;
    showIndicators?: boolean;
    showBadges?: boolean;
    badgeColor?: string;
    accentColor?: string;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const Dock: React.FC<DockProps>;
  export default Dock;
}

declare module '@/components/Plasma' {
  import React from 'react';
  export interface PlasmaProps {
    color?: string;
    speed?: number;
    direction?: 'forward' | 'reverse' | 'pingpong';
    scale?: number;
    twist?: number;
    wave?: number;
    softness?: number;
    shine?: number;
    brightness?: number;
    grain?: number;
    quality?: number;
    mouseInteractive?: boolean;
    intro?: boolean;
    fade?: number;
    opacity?: number;
    lightMode?: boolean;
    paused?: boolean;
    dpr?: number;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  export const Plasma: React.FC<PlasmaProps>;
  export default Plasma;
}

declare module '@/components/GlassSurface' {
  import React from 'react';
  export interface GlassSurfaceProps {
    children?: React.ReactNode;
    width?: number | string;
    height?: number | string;
    borderRadius?: number;
    borderWidth?: number;
    brightness?: number;
    opacity?: number;
    blur?: number;
    displace?: number;
    backgroundOpacity?: number;
    saturation?: number;
    distortionScale?: number;
    redOffset?: number;
    greenOffset?: number;
    blueOffset?: number;
    xChannel?: 'R' | 'G' | 'B' | 'A';
    yChannel?: 'R' | 'G' | 'B' | 'A';
    mixBlendMode?: string;
    refraction?: boolean;
    renderer?: 'auto' | 'webgl' | 'svg' | 'fallback';
    backdrop?: any;
    shape?: string;
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const GlassSurface: React.FC<GlassSurfaceProps>;
  export default GlassSurface;
}

declare module '@/components/GlassIcons' {
  import React from 'react';
  export interface GlassIconItem {
    id?: string | number;
    icon: React.ReactNode;
    label?: string;
    color?: string;
    href?: string;
    target?: string;
    className?: string;
    onClick?: (event: React.MouseEvent) => void;
  }
  export interface GlassIconsProps {
    items?: GlassIconItem[];
    size?: number;
    gap?: number;
    columns?: number;
    roundness?: number;
    refraction?: number;
    bevel?: number;
    dispersion?: number;
    frost?: number;
    shine?: number;
    tint?: string;
    tintOpacity?: number;
    iconColor?: string;
    plate?: 'tilt' | 'offset' | 'circle' | 'none';
    tilt?: number;
    spread?: number;
    hover?: 'lift' | 'float' | 'press' | 'none';
    parallax?: number;
    labels?: 'hover' | 'always' | 'none';
    intro?: boolean;
    theme?: 'dark' | 'light';
    className?: string;
    style?: React.CSSProperties;
    [key: string]: any;
  }
  const GlassIcons: React.FC<GlassIconsProps>;
  export default GlassIcons;
}
