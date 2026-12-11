import { describe, expect, it } from 'vitest';
import { workspaceCacheOwner } from './workspace-owner';

describe('workspaceCacheOwner',()=>{
 it('saves a guest workspace once it has been loaded',()=>{
  expect(workspaceCacheOwner(null,true,'guest')).toBe('guest');
  expect(workspaceCacheOwner(undefined,true,'guest')).toBe('guest');
 });
 it('does not save a guest workspace before it is loaded, so saved data is not overwritten',()=>{
  expect(workspaceCacheOwner(null,false,'guest')).toBeNull();
 });
 it('always saves for a signed-in user',()=>{
  expect(workspaceCacheOwner('u1',false,'guest')).toBe('u1');
  expect(workspaceCacheOwner('u1',true,'guest')).toBe('u1');
 });
});
