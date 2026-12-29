const ROSE_OUTER = [0, 72, 144, 216, 288];
const ROSE_MID = [28, 118, 208, 298];
const LILY_OUTER = [0, 120, 240];
const LILY_INNER = [60, 180, 300];

/** Centered at (0, 0), nominal radius ~15 */
export function renderRose(
  outer: string,
  mid: string,
  inner: string,
  core: string,
) {
  return (
    <>
      {ROSE_OUTER.map((deg) => (
        <path
          key={`o-${deg}`}
          d="M0 1 C-9 -1 -12 -10 -5 -13.5 C-2 -15 2 -15 5 -13.5 C12 -10 9 -1 0 1Z"
          fill={outer}
          stroke={core}
          strokeOpacity="0.22"
          strokeWidth="0.7"
          transform={`rotate(${deg})`}
        />
      ))}
      {ROSE_MID.map((deg) => (
        <path
          key={`m-${deg}`}
          d="M0 2 C-7.2 0.2 -8.8 -7.8 -3.5 -10.2 C-1 -11.4 1.8 -11.2 4 -9.8 C8.8 -7.2 7.2 0.2 0 2Z"
          fill={mid}
          stroke={core}
          strokeOpacity="0.2"
          strokeWidth="0.65"
          transform={`rotate(${deg})`}
        />
      ))}
      <path
        d="M-5.2 -1.2 C-5.8 -6 0 -7.6 3.8 -5.4 C7 -3.4 6.6 2.8 2.2 5 C-2.2 7 -6.2 3.8 -5.2 -1.2Z"
        fill={inner}
      />
      <path
        d="M-3.1 -0.8 C-2.8 -3.9 1.6 -4.5 3.1 -2 C4.3 0.2 2.4 3.4 -0.4 3.2 C-2.5 3 -3.4 1.2 -3.1 -0.8Z"
        fill={core}
        fillOpacity="0.88"
      />
      <path
        d="M-1.5 -0.8 C-0.6 -2.2 1.8 -1.8 1.4 0.1 C1.1 1.3 -0.5 1.7 -1.3 0.8"
        fill="none"
        stroke="#fff5f8"
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.85"
      />
    </>
  );
}

/** Centered at (0, 0), nominal radius ~15.5 */
export function renderLily(
  outer: string,
  inner: string,
  stripe: string,
  stamen: string,
) {
  return (
    <>
      {LILY_OUTER.map((deg) => (
        <g key={`lo-${deg}`} transform={`rotate(${deg})`}>
          <path
            d="M0 0.5 C-5.5 -3 -5.8 -10.5 0 -15.5 C5.8 -10.5 5.5 -3 0 0.5Z"
            fill={outer}
            stroke={stripe}
            strokeOpacity="0.65"
            strokeWidth="0.8"
          />
          <path
            d="M0 -1.5 Q0 -7 0 -11.5"
            fill="none"
            stroke={stripe}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.52"
          />
        </g>
      ))}
      {LILY_INNER.map((deg) => (
        <g key={`li-${deg}`} transform={`rotate(${deg})`}>
          <path
            d="M0 0.5 C-4.6 -2.8 -4.8 -9.8 0 -14.2 C4.8 -9.8 4.6 -2.8 0 0.5Z"
            fill={inner}
            stroke={stripe}
            strokeOpacity="0.58"
            strokeWidth="0.75"
          />
          <path
            d="M0 -1.2 Q0 -6.4 0 -10.2"
            fill="none"
            stroke={stripe}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.48"
          />
        </g>
      ))}
      <circle cx="0" cy="0" r="2.7" fill={stripe} fillOpacity="0.55" />
      <g stroke={stamen} strokeWidth="0.95" strokeLinecap="round" fill="none">
        <path d="M0 0 Q-3.2 -4.4 -4.8 -7.2" />
        <path d="M0 0 Q3.4 -4.2 5 -6.8" />
        <path d="M0 0 Q0.6 3.8 0.2 6.8" />
      </g>
      <circle cx="-4.8" cy="-7.2" r="1.45" fill={stamen} />
      <circle cx="5" cy="-6.8" r="1.45" fill={stamen} />
      <circle cx="0.2" cy="6.8" r="1.35" fill={stamen} />
    </>
  );
}

/** Upright lotus centered near (0, 0), nominal width ~30, height ~24 */
export function renderLotus(
  outer: string,
  mid: string,
  inner: string,
  base: string,
) {
  return (
    <>
      <path
        d="M0 9 C-6.5 9.8 -13.5 7.2 -15 0.5 C-10 -0.2 -4.5 2.6 0 9Z"
        fill={outer}
        stroke={base}
        strokeOpacity="0.25"
        strokeWidth="0.7"
      />
      <path
        d="M0 9 C6.5 9.8 13.5 7.2 15 0.5 C10 -0.2 4.5 2.6 0 9Z"
        fill={outer}
        stroke={base}
        strokeOpacity="0.25"
        strokeWidth="0.7"
      />
      <path
        d="M0 9 C-8 6 -12.5 -1 -9.5 -8.5 C-4.8 -5.4 -1.6 1 0 9Z"
        fill={mid}
        stroke={base}
        strokeOpacity="0.24"
        strokeWidth="0.7"
      />
      <path
        d="M0 9 C8 6 12.5 -1 9.5 -8.5 C4.8 -5.4 1.6 1 0 9Z"
        fill={mid}
        stroke={base}
        strokeOpacity="0.24"
        strokeWidth="0.7"
      />
      <path
        d="M0 8.8 C-6 4.2 -7.4 -4.5 -3.6 -11.8 C-0.5 -7.5 0 -1.5 0 8.8Z"
        fill={outer}
        stroke={base}
        strokeOpacity="0.24"
        strokeWidth="0.65"
      />
      <path
        d="M0 8.8 C6 4.2 7.4 -4.5 3.6 -11.8 C0.5 -7.5 0 -1.5 0 8.8Z"
        fill={outer}
        stroke={base}
        strokeOpacity="0.24"
        strokeWidth="0.65"
      />
      <path
        d="M0 8.5 C-5.2 2.5 -5.4 -6.8 0 -14.2 C5.4 -6.8 5.2 2.5 0 8.5Z"
        fill={inner}
        stroke={mid}
        strokeWidth="0.85"
      />
      <ellipse cx="0" cy="7.8" rx="3.4" ry="1.6" fill="#fde68a" fillOpacity="0.92" />
      <path
        d="M-5.2 8.8 Q0 11.8 5.2 8.8"
        fill="none"
        stroke={base}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </>
  );
}
