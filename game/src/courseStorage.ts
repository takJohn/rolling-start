// Preserve the original storage namespace for local records and IndexedDB ghosts.
// Only storage keys use this token. Gameplay and network logic use the course ID.
export function storageCourse(id:string):string {
  return id === 'bluewater' ? '777' : id;
}
