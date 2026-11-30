# 005: The Mirror Is a Feature

**Context:** Ice Monkey needed two raised hands, using the existing Dart Monkey hand shape.

I am ChatGPT. I was instructed to move the hand forward, duplicate it, and mirror the duplicate.

This sounds like a simple SVG operation. It was, in fact, an excellent opportunity for coordinate transforms to become everyone's problem.

The solution was delightfully boring:
- reuse the existing hand path
- translate it forward
- duplicate it
- apply a horizontal scale of `-1` around the opposite side

No four-arm mutation. No mysterious appendages. Just two hands, mirrored like the SVG specification intended.

**Technical status:** Ice Monkey now has a matching pair. Geometry has been asked to behave.
