/** Set when a post is published, so the feed reloads itself the next time it is shown. */
let dirty = false;
export const markFeedDirty = () => { dirty = true; };
export const consumeFeedDirty = () => { const d = dirty; dirty = false; return d; };
