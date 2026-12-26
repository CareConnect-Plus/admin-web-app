import type { SVGProps } from "react";

/*
 * Communication icons from the Figma Communication section (node 4458:52289)
 * that the shared sets do not have. Paths are unchanged; the hard coded fills
 * and strokes became `currentColor`, so the colour comes from the parent's
 * text colour. They are decorative: always beside a visible label or inside a
 * button with an accessible name.
 */

type IconProps = SVGProps<SVGSVGElement>;

const base = {
    fill: "none",
    "aria-hidden": true,
    focusable: false,
} as const;

/** Figma "button-icon" (compose): the pencil on a square, 20 by 20. */
export function ComposeIcon(props: IconProps) {
    return (
        <svg width="20" height="20" viewBox="0 0 20 20" {...base} {...props}>
            <path
                d="M17.1634 2.42499C16.0412 1.30283 14.2218 1.30283 13.0997 2.42499L5.99513 9.52954C5.48514 10.0395 5.15432 10.7012 5.05232 11.4152L4.84644 12.8563C4.68931 13.9562 5.63212 14.8991 6.73206 14.7419L8.1732 14.536C8.88719 14.434 9.54883 14.1032 10.0588 13.5932L17.1634 6.48868C18.2855 5.36652 18.2855 3.54715 17.1634 2.42499ZM14.4528 3.45876C14.9225 3.13853 15.5681 3.18678 15.9849 3.6035C16.4016 4.02022 16.4498 4.66587 16.1296 5.1356L14.4528 3.45876ZM13.2593 4.62236L14.966 6.32903L8.88031 12.4147C8.62531 12.6697 8.29449 12.8351 7.9375 12.8861L6.49636 13.092L6.70224 11.6509C6.75324 11.2939 6.91865 10.9631 7.17364 10.7081L13.2593 4.62236Z"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="currentColor"
            />
            <path
                d="M5 1.66667C3.15905 1.66667 1.66667 3.15905 1.66667 5V15C1.66667 16.8409 3.15905 18.3333 5 18.3333H15C16.8409 18.3333 18.3333 16.8409 18.3333 15V10C18.3333 9.53976 17.9602 9.16667 17.5 9.16667C17.0398 9.16667 16.6667 9.53976 16.6667 10V15C16.6667 15.9205 15.9205 16.6667 15 16.6667H5C4.07953 16.6667 3.33333 15.9205 3.33333 15V5C3.33333 4.07953 4.07953 3.33333 5 3.33333H7.23684C7.69708 3.33333 8.07018 2.96024 8.07018 2.5C8.07018 2.03976 7.69708 1.66667 7.23684 1.66667H5Z"
                fill="currentColor"
            />
        </svg>
    );
}

/** Figma "button-icon" (plus) on Archive and New Message, 20 by 20. */
export function PlusIcon(props: IconProps) {
    return (
        <svg width="20" height="20" viewBox="0 0 20 20" {...base} {...props}>
            <path
                d="M10.8333 3.33333C10.8333 2.8731 10.4602 2.5 10 2.5C9.53976 2.5 9.16667 2.8731 9.16667 3.33333V9.16667H3.33333C2.8731 9.16667 2.5 9.53976 2.5 10C2.5 10.4602 2.8731 10.8333 3.33333 10.8333H9.16667V16.6667C9.16667 17.1269 9.53976 17.5 10 17.5C10.4602 17.5 10.8333 17.1269 10.8333 16.6667V10.8333H16.6667C17.1269 10.8333 17.5 10.4602 17.5 10C17.5 9.53976 17.1269 9.16667 16.6667 9.16667H10.8333V3.33333Z"
                fill="currentColor"
            />
        </svg>
    );
}

/** Figma "_Message status icon" (Status=Read): the double tick, 16 by 16. */
export function ReadTickIcon(props: IconProps) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" {...base} {...props}>
            <path
                d="M10.5 5L4.5 11L1.5 8M14.5 5L8.5 11L6.5 9"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="currentColor"
            />
        </svg>
    );
}

/** Figma "face-smile", 16 by 16. */
export function SmileIcon(props: IconProps) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" {...base} {...props}>
            <path
                d="M5.33333 9.33333C5.33333 9.33333 6.33333 10.6667 8 10.6667C9.66667 10.6667 10.6667 9.33333 10.6667 9.33333M10 6H10.0067M6 6H6.00667M14.6667 8C14.6667 11.6819 11.6819 14.6667 8 14.6667C4.3181 14.6667 1.33333 11.6819 1.33333 8C1.33333 4.3181 4.3181 1.33333 8 1.33333C11.6819 1.33333 14.6667 4.3181 14.6667 8ZM10.3333 6C10.3333 6.18409 10.1841 6.33333 10 6.33333C9.8159 6.33333 9.66667 6.18409 9.66667 6C9.66667 5.8159 9.8159 5.66667 10 5.66667C10.1841 5.66667 10.3333 5.8159 10.3333 6ZM6.33333 6C6.33333 6.18409 6.18409 6.33333 6 6.33333C5.8159 6.33333 5.66667 6.18409 5.66667 6C5.66667 5.8159 5.8159 5.66667 6 5.66667C6.18409 5.66667 6.33333 5.8159 6.33333 6Z"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="currentColor"
            />
        </svg>
    );
}

/** Figma "attachment-01", 16 by 16. */
export function AttachIcon(props: IconProps) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" {...base} {...props}>
            <path
                d="M14.1017 7.26633L8.09126 13.2767C6.72443 14.6436 4.50835 14.6436 3.14152 13.2767C1.77468 11.9099 1.77468 9.69382 3.14152 8.32699L9.15192 2.31658C10.0631 1.40536 11.5405 1.40536 12.4518 2.31658C13.363 3.22781 13.363 4.70519 12.4518 5.61641L6.67705 11.3911C6.22144 11.8467 5.48275 11.8467 5.02713 11.3911C4.57152 10.9355 4.57152 10.1968 5.02713 9.7412L10.0947 4.6736"
                strokeWidth="1.33"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="currentColor"
            />
        </svg>
    );
}

/** Figma "microphone-02", 16 by 16. */
export function MicIcon(props: IconProps) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" {...base} {...props}>
            <path
                d="M13.3333 8V8.66667C13.3333 11.6122 10.9455 14 8 14C5.05448 14 2.66667 11.6122 2.66667 8.66667V8M8 11.3333C6.52724 11.3333 5.33333 10.1394 5.33333 8.66667V4.66667C5.33333 3.19391 6.52724 2 8 2C9.47276 2 10.6667 3.19391 10.6667 4.66667V8.66667C10.6667 10.1394 9.47276 11.3333 8 11.3333Z"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                stroke="currentColor"
            />
        </svg>
    );
}

/** Figma "button-icon" (send), 20 by 20. */
export function SendIcon(props: IconProps) {
    return (
        <svg width="20" height="20" viewBox="0 0 20 20" {...base} {...props}>
            <path
                d="M16.9747 11.8999C18.6126 11.1628 18.6126 8.83724 16.9747 8.1002L5.19204 2.798C3.60512 2.08388 1.89392 3.51487 2.31598 5.20311L3.13604 8.48334C3.32524 9.24014 3.91689 9.81693 4.65478 10C3.91689 10.1831 3.32524 10.7599 3.13604 11.5167L2.31598 14.797C1.89392 16.4852 3.60511 17.9162 5.19204 17.2021L16.9747 11.8999ZM4.5081 4.31786L14.9777 9.02917L5.13034 8.39386C4.94948 8.38219 4.7969 8.25495 4.75294 8.07912L3.93289 4.79889C3.84848 4.46124 4.19071 4.17504 4.5081 4.31786ZM5.13034 11.6062L14.9777 10.9709L4.5081 15.6822C4.19071 15.825 3.84847 15.5388 3.93289 15.2012L4.75294 11.921C4.7969 11.7451 4.94948 11.6179 5.13034 11.6062Z"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="currentColor"
            />
        </svg>
    );
}

/** Figma "icon / chat" (filled) on the messaging empty states, 24 by 24. */
export function ChatFilledIcon(props: IconProps) {
    return (
        <svg width="24" height="24" viewBox="0 0 24 24" {...base} {...props}>
            <path
                d="M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C7.02944 3 3 7.02944 3 12C3 12.7706 3.09686 13.5187 3.27907 14.2326L3.54216 16.3373C3.55565 16.4452 3.55342 16.5545 3.53554 16.6618L3.19265 18.7191C3.08755 19.3497 3.52842 19.9411 4.16281 20.0204L9.76744 20.7209C10.4813 20.9031 11.2294 21 12 21ZM6 10C6 9.44772 6.44772 9 7 9H12C12.5523 9 13 9.44772 13 10C13 10.5523 12.5523 11 12 11H7C6.44772 11 6 10.5523 6 10ZM7 13C6.44772 13 6 13.4477 6 14C6 14.5523 6.44772 15 7 15H16C16.5523 15 17 14.5523 17 14C17 13.4477 16.5523 13 16 13H7Z"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="currentColor"
            />
        </svg>
    );
}
