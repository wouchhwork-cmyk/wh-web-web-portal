/**
 * THE ICON SET.
 *
 * Every mark in the product comes from here, and the reason it is one file
 * is the reason any design system has one: the moment two screens draw a
 * "close" differently, the product stops reading as one thing. A stray
 * × typed into a button is a different shape, a different weight and a
 * different optical centre from the one beside it, and nobody notices WHY
 * the screen feels untidy — they just see that it does.
 *
 * LUCIDE, VENDORED, NOT LINKED. The geometry is Lucide (ISC licence,
 * https://lucide.dev), drawn on a 24×24 grid with a 2px stroke, round caps
 * and round joins. The subset the product actually uses is copied in rather
 * than pulled from a CDN at runtime: a prototype that cannot be opened on a
 * train is a prototype nobody reviews, and an icon that arrives late is an
 * icon that makes every screen jump once on load.
 *
 *   Copyright (c) 2026 Lucide Icons and Contributors, ISC licence.
 *   https://github.com/lucide-icons/lucide/blob/main/LICENSE
 *
 * BOTH NOTICES ARE IN `v2/NOTICE.md`, AND THERE ARE TWO. Lucide carries an
 * ISC licence over the whole set and an MIT one over the part that descends
 * from Feather; distributing the geometry means distributing both. 27 of
 * the 88 icons here are Feather-derived and are named individually in that
 * file. ADDING AN ICON MEANS CHECKING LUCIDE'S OWN LICENSE for whether it
 * is on their Feather list, and adding it to ours if it is — a comment
 * saying "ISC" over a file that also contains MIT work is not a notice.
 *
 * STROKE, NOT FILL, AND `currentColor`. An icon takes the colour of the text
 * it sits beside, so there is no palette here and nothing to keep in step
 * with the theme — light mode, dark mode and a disabled control all come
 * out right without this file knowing any of them exist.
 *
 * THE STROKE IS A CONSTANT 1.5 CSS PIXELS AT EVERY SIZE, and that takes
 * arithmetic rather than a fixed attribute. Lucide is drawn on a 24-unit
 * grid for a 2-unit stroke, so an SVG shrunk to a 16px box scales the stroke
 * down with everything else and renders 1.33px. Nudging the attribute per
 * call is how an icon set drifts, so the weight is named once in CSS pixels
 * and the attribute is solved for:
 *
 *     stroke-width = STROKE_PX * 24 / size
 *
 * giving 2.25 at 16px, 1.8 at 20px and 2 at 24px, which all come out at the
 * same 1.5px on the glass.
 *
 * WHY 1.5 AND NOT THE 1.33 WE SHIPPED. Two reasons, and the second is the
 * one that settles it. Every icon set surveyed that publishes a target
 * weight states 1.5 CSS px, across sizes. And 1.33px cannot land on the
 * pixel grid: at the 2× scale most of this product is read on it is 2.67
 * device pixels, so every horizontal rule in every icon is painted as two
 * solid rows plus a grey one. 1.5px is exactly 3 device pixels. The old
 * note here argued the lighter line sat better beside 13–14px text; what
 * it was actually describing is an icon set rendered slightly out of focus.
 *
 * `vector-effect: non-scaling-stroke` would also hold the weight constant,
 * and is not used, because it holds it at the AUTHORED weight — 2px, far too
 * heavy beside small text — and offers nowhere to say otherwise.
 */

/*
 * THE NAMES ARE LUCIDE'S, UNCHANGED.
 *
 * Renaming them to product words — `nav-inbox`, `icon-close` — looks
 * tidier for a week and then costs an hour every time somebody wants a new
 * one: they have to find the Lucide name, then find what we called it, then
 * add a third name of their own. Keeping Lucide's names means the gallery at
 * lucide.dev is this file's documentation.
 */
export const ICONS = {
  'activity':
    '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />',
  'archive':
    '<rect width="20" height="5" x="2" y="3" rx="1" /> <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" /> <path d="M10 12h4" />',
  'arrow-left':
    '<path d="m12 19-7-7 7-7" /> <path d="M19 12H5" />',
  'arrow-right':
    '<path d="M5 12h14" /> <path d="m12 5 7 7-7 7" />',
  'arrow-up-down':
    '<path d="m21 16-4 4-4-4" /> <path d="M17 20V4" /> <path d="m3 8 4-4 4 4" /> <path d="M7 4v16" />',
  'at-sign':
    '<circle cx="12" cy="12" r="4" /> <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />',
  'bell':
    '<path d="M10.268 21a2 2 0 0 0 3.464 0" /> <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />',
  'bookmark':
    '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />',
  'brain':
    '<path d="M12 18V5" /> <path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4" /> <path d="M17.707 6.294A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294" /> <path d="M17.996 5.125a4 4 0 0 1 2.526 5.77" /> <path d="M18 18a4 4 0 0 0 2-7.465" /> <path d="M19.967 17.482a4 4 0 1 1-7.967.517 4 4 0 1 1-7.967-.517" /> <path d="M6 18a4 4 0 0 1-2-7.465" /> <path d="M6.004 5.125a4 4 0 0 0-2.526 5.77" />',
  'building':
    '<path d="M12 10h.01" /> <path d="M12 14h.01" /> <path d="M12 6h.01" /> <path d="M16 10h.01" /> <path d="M16 14h.01" /> <path d="M16 6h.01" /> <path d="M8 10h.01" /> <path d="M8 14h.01" /> <path d="M8 6h.01" /> <path d="M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" /> <rect x="4" y="2" width="16" height="20" rx="2" />',
  'building-2':
    '<path d="M10 12h4" /> <path d="M10 8h4" /> <path d="M14 21v-3a2 2 0 0 0-4 0v3" /> <path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" /> <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />',
  'calendar':
    '<path d="M8 2v3" /> <path d="M16 2v3" /> <rect x="3" y="3" width="18" height="18" rx="2" /> <path d="M3 9h18" />',
  'camera':
    '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /> <circle cx="12" cy="13" r="3" />',
  'chart-column':
    '<path d="M3 3v16a2 2 0 0 0 2 2h16" /> <path d="M18 17V9" /> <path d="M13 17V5" /> <path d="M8 17v-3" />',
  'check':
    '<path d="M20 6 9 17l-5-5" />',
  'chevron-down':
    '<path d="m6 9 6 6 6-6" />',
  'chevron-left':
    '<path d="m15 18-6-6 6-6" />',
  'chevron-right':
    '<path d="m9 18 6-6-6-6" />',
  'chevron-up':
    '<path d="m18 15-6-6-6 6" />',
  'chevrons-up-down':
    '<path d="m7 15 5 5 5-5" /> <path d="m7 9 5-5 5 5" />',
  'circle-alert':
    '<circle cx="12" cy="12" r="10" /> <line x1="12" x2="12" y1="8" y2="12" /> <line x1="12" x2="12.01" y1="16" y2="16" />',
  'circle-check':
    '<circle cx="12" cy="12" r="10" /> <path d="m16 9-5.5 5.5L8 12" />',
  'circle-dot':
    '<circle cx="12" cy="12" r="1" /> <circle cx="12" cy="12" r="10" />',
  'circle-help':
    '<circle cx="12" cy="12" r="10" /> <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" /> <path d="M12 17h.01" />',
  'circle-user':
    '<circle cx="12" cy="12" r="10" /> <circle cx="12" cy="10" r="3" /> <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />',
  'circle-x':
    '<circle cx="12" cy="12" r="10" /> <path d="m15 9-6 6" /> <path d="m9 9 6 6" />',
  'clock':
    '<circle cx="12" cy="12" r="10" /> <path d="M12 6v6l4 2" />',
  'command':
    '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />',
  'copy':
    '<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /> <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
  'corner-up-left':
    '<path d="M20 20v-7a4 4 0 0 0-4-4H4" /> <path d="M9 14 4 9l5-5" />',
  'credit-card':
    '<rect width="20" height="14" x="2" y="5" rx="2" /> <line x1="2" x2="22" y1="10" y2="10" /> <path d="M6 14h2" />',
  'download':
    '<path d="M12 15V3" /> <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /> <path d="m7 10 5 5 5-5" />',
  'ellipsis':
    '<circle cx="12" cy="12" r="1" /> <circle cx="19" cy="12" r="1" /> <circle cx="5" cy="12" r="1" />',
  'ellipsis-vertical':
    '<circle cx="12" cy="12" r="1" /> <circle cx="12" cy="5" r="1" /> <circle cx="12" cy="19" r="1" />',
  'external-link':
    '<path d="M15 3h6v6" /> <path d="M10 14 21 3" /> <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />',
  'eye':
    '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /> <circle cx="12" cy="12" r="3" />',
  'eye-off':
    '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" /> <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" /> <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" /> <path d="m2 2 20 20" />',
  'filter':
    '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z" />',
  'flag':
    '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528" />',
  'gauge':
    '<path d="m12 14 4-4" /> <path d="M3.34 19a10 10 0 1 1 17.32 0" />',
  'grid-3x3':
    '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M3 9h18" /> <path d="M3 15h18" /> <path d="M9 3v18" /> <path d="M15 3v18" />',
  'handshake':
    '<path d="m11 17 2 2a1 1 0 1 0 3-3" /> <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" /> <path d="m21 3 1 11h-2" /> <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" /> <path d="M3 4h8" />',
  'hash':
    '<line x1="4" x2="20" y1="9" y2="9" /> <line x1="4" x2="20" y1="15" y2="15" /> <line x1="10" x2="8" y1="3" y2="21" /> <line x1="16" x2="14" y1="3" y2="21" />',
  'heart':
    '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />',
  'heart-pulse':
    '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" /> <path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />',
  'image':
    '<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /> <circle cx="9" cy="9" r="2" /> <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  'inbox':
    '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12" /> <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11" />',
  'info':
    '<circle cx="12" cy="12" r="10" /> <path d="M12 16v-4" /> <path d="M12 8h.01" />',
  'key-round':
    '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" /> <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />',
  'link':
    '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" /> <path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" /> <path d="m9 15 6-6" />',
  'list-filter':
    '<path d="M2 5h20" /> <path d="M6 12h12" /> <path d="M9 19h6" />',
  'loader-circle':
    '<path d="M21 12a9 9 0 1 1-6.219-8.56" />',
  'lock':
    '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /> <path d="M7 11V7a5 5 0 0 1 10 0v4" />',
  'log-out':
    '<path d="m16 17 5-5-5-5" /> <path d="M21 12H9" /> <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />',
  'message-circle':
    '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />',
  'message-square-text':
    '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" /> <path d="M7 11h10" /> <path d="M7 15h6" /> <path d="M7 7h8" />',
  'minus':
    '<path d="M5 12h14" />',
  'moon':
    '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />',
  'panel-left':
    '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M9 3v18" />',
  'paperclip':
    '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551" />',
  'pause':
    '<rect x="14" y="3" width="5" height="18" rx="1" /> <rect x="5" y="3" width="5" height="18" rx="1" />',
  'pencil':
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /> <path d="m15 5 4 4" />',
  'play':
    '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />',
  'plug':
    '<path d="M12 22v-5" /> <path d="M15 8V2" /> <path d="M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z" /> <path d="M9 8V2" />',
  'plus':
    '<path d="M5 12h14" /> <path d="M12 5v14" />',
  'radar':
    '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34" /> <path d="M4 6h.01" /> <path d="M2.29 9.62a10 10 0 1 0 19.02-1.27" /> <path d="M16.24 7.76a6 6 0 1 0-8.01 8.91" /> <path d="M12 18h.01" /> <path d="M17.99 11.66a6 6 0 0 1-2.22 5.01" /> <circle cx="12" cy="12" r="2" /> <path d="m13.41 10.59 5.66-5.66" />',
  'rotate-ccw':
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /> <path d="M3 3v5h5" />',
  'scroll-text':
    '<path d="M15 12h-5" /> <path d="M15 8h-5" /> <path d="M19 17V5a2 2 0 0 0-2-2H4" /> <path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />',
  'search':
    '<path d="m21 21-4.34-4.34" /> <circle cx="11" cy="11" r="8" />',
  'send':
    '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z" /> <path d="M20.7 3.3 9.34 14.66" />',
  'settings':
    '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /> <circle cx="12" cy="12" r="3" />',
  'share-2':
    '<circle cx="18" cy="5" r="3" /> <circle cx="6" cy="12" r="3" /> <circle cx="18" cy="19" r="3" /> <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" /> <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />',
  'shield-check':
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" />',
  'smile':
    '<path d="M15 10V9" /> <path d="M16.472 15a6 6 0 0 1-8.943 0" /> <path d="M9 10V9" /> <circle cx="12" cy="12" r="10" />',
  'sparkles':
    '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /> <path d="M20 2v4" /> <path d="M22 4h-4" /> <circle cx="4" cy="20" r="2" />',
  'square-check':
    '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="m16 9-5.5 5.5L8 12" />',
  'star':
    '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />',
  'menu':
    '<path d="M4 6h16" /> <path d="M4 12h16" /> <path d="M4 18h16" />',
  'monitor':
    '<rect width="20" height="14" x="2" y="3" rx="2" /> <path d="M8 21h8" /> <path d="M12 17v4" />',
  'sun':
    '<circle cx="12" cy="12" r="4" /> <path d="M12 2v2" /> <path d="M12 20v2" /> <path d="m4.93 4.93 1.41 1.41" /> <path d="m17.66 17.66 1.41 1.41" /> <path d="M2 12h2" /> <path d="M20 12h2" /> <path d="m6.34 17.66-1.41 1.41" /> <path d="m19.07 4.93-1.41 1.41" />',
  'trash-2':
    '<path d="M10 11v6" /> <path d="M14 11v6" /> <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /> <path d="M3 6h18" /> <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />',
  'trending-down':
    '<path d="M16 17h6v-6" /> <path d="m22 17-8.5-8.5-5 5L2 7" />',
  'trending-up':
    '<path d="M16 7h6v6" /> <path d="m22 7-8.5 8.5-5-5L2 17" />',
  'triangle-alert':
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /> <path d="M12 9v4" /> <path d="M12 17h.01" />',
  'user':
    '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /> <circle cx="12" cy="7" r="4" />',
  'users':
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" />',
  'video':
    '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" /> <rect x="2" y="6" width="14" height="12" rx="2" />',
  'x':
    '<path d="M18 6 6 18" /> <path d="m6 6 12 12" />',

  /*
   * ═══ OURS, NOT LUCIDE'S ══════════════════════════════════════════════
   *
   * FIVE MARKS FOR THE FIVE THINGS ONLY THIS PRODUCT HAS. Everything above
   * is Lucide, and Lucide is right for everything that is not ours: a close,
   * a star, a credit card, a cog. It has no icon for "the morning briefing",
   * "a spike in what people are saying", "somebody put you on their story",
   * "a deal with two sides" or "what each person is carrying", because
   * nobody's icon set does — and the nearest stock mark for each was saying
   * something else:
   *
   *   sun        is the light-mode control, sitting in the same sidebar as
   *              the Today it also stood for. One shape, two meanings, 1,200
   *              pixels apart.
   *   radar      is a sweep looking for something that might be there. A
   *              signal here is something that already happened and is
   *              measurable: 140 in seven days against a normal of 31.
   *   camera     is the thing that takes a picture, not the thing somebody
   *              put you in — and Our posts is the grid two rows below.
   *   handshake  is the agreement. The product's whole point is the part
   *              before it, where two sides are each putting something in
   *              and only one of them has been counted.
   *   gauge      is a dial with a needle, which means a RATE, and it is
   *              already the Rate limits mark on the platform console.
   *              Workload is a list of people with different amounts
   *              against their names.
   *
   * Drawn on Lucide's own grid so they sit in the same set: 24×24, 2-unit
   * stroke, round caps and joins, no fill, nothing smaller than about 2
   * units across so none of it vanishes at 16px. These are ours, so they are
   * covered by neither notice in NOTICE.md and that file says so.
   */

  /* THE MORNING, NOT THE WEATHER. Half a sun on a horizon: the day starting,
     which is what a briefing is, and a shape the light-mode sun 1,200 pixels
     below it cannot be mistaken for.

     NO RAYS, AND THAT TOOK THREE TRIES. Five rays closed into a blob at
     16px; three did too; one vertical ray read as a stray tick floating
     above the dome, because at 16px the gap between it and the arc is a
     pixel and a half. Two shapes is what survives the size this is actually
     drawn at, and an arch over a line is confusable with nothing else in
     this sidebar — which is the bar an icon has to clear here, since the
     word beside it is what settles the meaning. */
  'wh-today':
    '<path d="M3 17.5h18" /> <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />',

  /* A SPIKE ON A FLAT LINE, which is what this product calls a signal: not
     a trend, not a sweep — the week something went up and came back.

     TALL AND NARROW, because a wide one reads as a tent and a jagged one
     reads as a heartbeat, which is `activity`, which is the platform
     console's Overview. 12 units of the 24 are the peak. */
  'wh-signal':
    '<path d="M4 17.5h4.5L11 5l2.5 12.5H20" />',

  /* THE PORTRAIT FRAME AND THE BAR ACROSS THE TOP. Nothing else in this
     product is portrait, and the progress bar is the one piece of a story
     that no other surface has. Together they are unmistakable at 16px and
     impossible to confuse with the camera or the grid. */
  'wh-story':
    '<rect x="6.5" y="3" width="11" height="18" rx="2.5" /> <path d="M9.5 6.5h5" />',

  /* TWO SIDES, AND THE PART THEY SHARE. A deal here is two claims — what
     we think it is worth and what they have offered — and the screen exists
     to hold both. Two circles, overlapping, is the only mark in the set with
     nothing inside it: the overlap is the subject. */
  'wh-partnership':
    '<circle cx="9" cy="12" r="5.5" /> <circle cx="15" cy="12" r="5.5" />',

  /* A COLUMN OF PEOPLE WITH DIFFERENT AMOUNTS AGAINST THEM, which is the
     shape of the screen itself. The rail is the Who column; the three bars
     are what each is carrying, longest first, because that is the order the
     table is sorted in. */
  'wh-workload':
    '<path d="M4.5 3.5v17" /> <path d="M4.5 8h14" /> <path d="M4.5 13h9" /> <path d="M4.5 18h5" />',
};

const NS = 'http://www.w3.org/2000/svg';

/**
 * One icon, as an element.
 *
 * DECORATIVE BY DEFAULT, and that is the honest default. Nearly every icon
 * in this product sits beside the word it means — "Inbox" next to the
 * tray, "Pause" next to the two bars — and a screen reader that announces
 * both reads the label twice. `aria-hidden` is therefore on unless a `label`
 * is given, which is the case where the icon is the ONLY thing in a control
 * and the label is the control's whole accessible name.
 *
 * The house rule stands behind that choice: the word settles it, and the
 * icon is a second, redundant signal. Anywhere an icon has to carry meaning
 * alone, pass a label and think twice.
 */
/**
 * The weight every icon renders at, in CSS pixels, before the box scales it.
 * One number, one place: see the note at the top of this file for why 1.5.
 */
const STROKE_PX = 1.5;

/** Lucide's grid. The stroke attribute is solved against it, so it is named. */
const GRID = 24;

export function icon(name, { size = 16, label = null, cls = '', stroke = null } = {}) {
  const body = ICONS[name];
  /*
   * A MISSING ICON IS A VISIBLE HOLE, NOT A SILENT ONE. Returning null for a
   * typo leaves a button with a gap in it that looks like a styling bug and
   * gets chased for twenty minutes; an empty box with the name in its title
   * says what is wrong in the place it went wrong.
   */
  if (!body) {
    const miss = document.createElementNS(NS, 'svg');
    miss.setAttribute('viewBox', '0 0 24 24');
    miss.setAttribute('width', size);
    miss.setAttribute('height', size);
    miss.setAttribute('class', `i i-missing ${cls}`.trim());
    miss.innerHTML = '<rect x="3" y="3" width="18" height="18" rx="3" fill="none"'
      + ` stroke="currentColor" stroke-width="${(STROKE_PX * GRID) / size}"`
      + ' stroke-dasharray="3 2"/>';
    miss.appendChild(titleNode(`no icon named ${name}`));
    return miss;
  }

  const node = document.createElementNS(NS, 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('width', size);
  node.setAttribute('height', size);
  node.setAttribute('fill', 'none');
  node.setAttribute('stroke', 'currentColor');
  node.setAttribute('stroke-width', stroke ?? (STROKE_PX * GRID) / size);
  node.setAttribute('stroke-linecap', 'round');
  node.setAttribute('stroke-linejoin', 'round');
  node.setAttribute('class', `i i-${name} ${cls}`.trim());
  /*
   * NOT FOCUSABLE. Internet Explorer's default made every inline SVG a tab
   * stop; the attribute is harmless everywhere else and still worth setting,
   * because an icon inside a button must never be a second thing to tab to.
   */
  node.setAttribute('focusable', 'false');
  node.innerHTML = body;

  if (label) {
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
  } else {
    node.setAttribute('aria-hidden', 'true');
  }
  return node;
}

function titleNode(text) {
  const t = document.createElementNS(NS, 'title');
  t.textContent = text;
  return t;
}

/** Whether a name exists, for code that picks an icon from data. */
export function hasIcon(name) {
  return Object.hasOwn(ICONS, name);
}
