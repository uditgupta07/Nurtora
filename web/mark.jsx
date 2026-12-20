export function NoraMark({ size = 52 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <linearGradient id="petal" x1="0" y1="0" x2=".9" y2=".85">
          <stop stopColor="#bc9df1" />
          <stop offset="1" stopColor="#7954b4" />
        </linearGradient>
      </defs>
      <path
        d="M30 5c1-4 6-4 7 0 3 16 7 21 22 25 4 1 4 5 0 6-14 3-20 9-23 23-1 4-6 4-7 0C25 44 20 39 6 36c-4-1-4-5 0-6 15-4 20-9 24-25Z"
        fill="url(#petal)"
      />
      <path
        d="M52 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M10 41q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7"
        fill="#9775cf"
      />
      <path
        d="M26 32v2m13-2v2m-10 4q3 4 7 0"
        fill="none"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
