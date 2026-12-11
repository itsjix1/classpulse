// Whose local snapshot to write. A signed-in user always has one. A guest's is written only after it has been loaded,
// so the empty first render cannot overwrite saved guest data.
export function workspaceCacheOwner(userId:string|null|undefined,loaded:boolean,guestId:string):string|null{if(userId)return userId;return loaded?guestId:null}
