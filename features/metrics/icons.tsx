import type { SVGProps } from "react";

/*
 * The solid 24 by 24 icons of the Operational Metrics empty states, exported
 * from the Figma (nodes 4604:119311 and 4604:119326). Paths are unchanged, only
 * the hard coded fills became `currentColor`.
 */

/** Figma "icon / calendar", solid. */
export function CalendarSolidIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            focusable="false"
            {...props}
        >
            <path
                d="M8 1C8.55228 1 9 1.44772 9 2V3.5H7V2C7 1.44772 7.44772 1 8 1Z"
                fill="currentColor"
            />
            <path
                d="M15 4H9V5C9 5.55228 8.55228 6 8 6C7.44772 6 7 5.55228 7 5V4H6C4.34315 4 3 5.34315 3 7V7.5H21V7C21 5.34315 19.6569 4 18 4H17V5C17 5.55228 16.5523 6 16 6C15.4477 6 15 5.55228 15 5V4Z"
                fill="currentColor"
            />
            <path
                d="M3 9.5V18C3 19.6569 4.34315 21 6 21H18C19.6569 21 21 19.6569 21 18V9.5H3Z"
                fill="currentColor"
            />
            <path
                d="M17 2C17 1.44772 16.5523 1 16 1C15.4477 1 15 1.44772 15 2V3.5H17V2Z"
                fill="currentColor"
            />
        </svg>
    );
}

/** Figma "icon / chart-up", solid. */
export function ChartUpSolidIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            focusable="false"
            {...props}
        >
            <path
                d="M5 4H19C20.6569 4 22 5.34315 22 7V17C22 18.6569 20.6569 20 19 20H5C3.34315 20 2 18.6569 2 17V7C2 5.34315 3.34315 4 5 4ZM5.29289 14.9597C4.90237 15.3502 4.90237 15.9833 5.29289 16.3739C5.68342 16.7644 6.31658 16.7644 6.70711 16.3739L10.0678 13.0132L11.3675 14.0746C11.7759 14.4081 12.3731 14.3673 12.7322 13.9812L16.0028 10.4652L17.2705 11.8174C17.6482 12.2203 18.281 12.2407 18.6839 11.863C19.0869 11.4852 19.1073 10.8524 18.7295 10.4495L16.7295 8.31615C16.54 8.11401 16.2751 7.99956 15.9981 8.00009C15.721 8.00063 15.4565 8.11611 15.2678 8.31899L11.9064 11.9325L10.6325 10.8922C10.2349 10.5675 9.65592 10.5966 9.29289 10.9597L5.29289 14.9597Z"
                fillRule="evenodd"
                clipRule="evenodd"
                fill="currentColor"
            />
        </svg>
    );
}
