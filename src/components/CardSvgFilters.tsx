/**
 * Global procedural SVG optical & surface filter definitions mounted once in App.tsx.
 * Provides zero-404 woven linen, archival paper grain, micro-etched foil grooves,
 * and letterpress specular relief across CSS-rendered cards in grids and albums.
 */
export function CardSvgFilters() {
  return (
    <svg
      aria-hidden="true"
      className="fixed w-0 h-0 overflow-hidden pointer-events-none"
      focusable="false"
    >
      <defs>
        {/* 1. Archival Matte Paper Grain */}
        <filter id="folio-paper-grain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="3"
            seed="7"
            result="noise"
          />
          <feDiffuseLighting in="noise" lightingColor="#ffffff" surfaceScale="0.9" result="lit">
            <feDistantLight azimuth="45" elevation="62" />
          </feDiffuseLighting>
          <feColorMatrix
            in="lit"
            type="matrix"
            values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0.16 0"
          />
        </filter>

        {/* 2. Anisotropic Woven Linen Fabric */}
        <filter id="folio-linen-weave" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.06 0.92"
            numOctaves="2"
            seed="3"
            result="warp"
          />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.92 0.06"
            numOctaves="2"
            seed="11"
            result="weft"
          />
          <feBlend in="warp" in2="weft" mode="multiply" result="cloth" />
          <feDiffuseLighting in="cloth" lightingColor="#fffaf0" surfaceScale="1.6" result="litCloth">
            <feDistantLight azimuth="130" elevation="52" />
          </feDiffuseLighting>
          <feColorMatrix
            in="litCloth"
            type="matrix"
            values="0.35 0.35 0.35 0 0  0.35 0.35 0.35 0 0  0.35 0.35 0.35 0 0  0 0 0 0.36 0"
          />
        </filter>

        {/* 3. Micro-Etched Guilloche Foil Relief */}
        <filter id="folio-etched-relief" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="turbulence"
            baseFrequency="0.18 0.42"
            numOctaves="2"
            seed="19"
            result="grooves"
          />
          <feSpecularLighting
            in="grooves"
            surfaceScale="2.2"
            specularConstant="1.15"
            specularExponent="22"
            lightingColor="#f5d0fe"
            result="spec"
          >
            <feDistantLight azimuth="48" elevation="44" />
          </feSpecularLighting>
          <feColorMatrix
            in="spec"
            type="matrix"
            values="1 0 0 0 0  0 0.9 0 0 0  0 0 1.2 0 0  0 0 0 0.48 0"
          />
        </filter>

        {/* 4. Raised Letterpress / Embossed Specular Bevel */}
        <filter id="folio-emboss-bevel" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="blur" />
          <feSpecularLighting
            in="blur"
            surfaceScale="3.5"
            specularConstant="0.95"
            specularExponent="18"
            lightingColor="#ffffff"
            result="specOut"
          >
            <fePointLight x="60" y="40" z="120" />
          </feSpecularLighting>
          <feComposite in="specOut" in2="SourceAlpha" operator="in" result="specClip" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="specClip" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
