import type { Post } from '../types/post';

export const mergePost = (prev: Post[], doc: Post) =>
  prev.some(p => p._id === doc._id) ? prev : [doc, ...prev];
