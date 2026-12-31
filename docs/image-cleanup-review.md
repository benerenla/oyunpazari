# Image cleanup review

Continued using the built-in imagegen tool in reference-image edit mode.

Prompt used: Remove only the translucent central ItemSatis / itemsatış / itemsatis.com watermark. Reconstruct the area behind it. Preserve original artwork, characters, typography, Turkish sales text, layout, border, game logos and other seller branding. Do not redesign or add content. Retain the original aspect ratio.

New cleaned listing IDs: 3, 4, 19, 21, 22, 23, 24, 28, 33.

Outputs: `public/images/listings/cleaned/{id}.png`.

Unfinished listing IDs: 35, 36, 37. The edit group for 35 and 36 returned an output-stage safety rejection; no completed output was obtained for either. Listing 37 has the same original file content as 35. Their original images remain in use.

Visually reviewed without a visible ItemSatis watermark: 34, 46, 47, 48, 49, 50. Their original images are retained.

Image generation can alter fine details, including small screenshot text. Original files remain available, and the catalog records each edited image's original path.
