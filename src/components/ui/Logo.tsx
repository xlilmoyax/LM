/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Logo de marca LM.
 */

export function Logo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#0b0c10" stroke="#7c3aed" strokeWidth="2" />
      <path
        d="M8 12 L16 8 L24 12 M8 20 L16 24 L24 20"
        stroke="#7c3aed"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2" fill="#7c3aed" />
    </svg>
  );
}
