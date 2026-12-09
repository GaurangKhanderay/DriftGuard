import type { Rule } from '../types.js';
import { dg001MissingPath } from './dg001-missing-path.js';
import { dg002UnknownScript } from './dg002-unknown-script.js';
import { dg003WrongPackageManager } from './dg003-wrong-package-manager.js';
import { dg004VersionMismatch } from './dg004-version-mismatch.js';
import { dg005CrossFileConflict } from './dg005-cross-file-conflict.js';
import { dg006ShadowedFile } from './dg006-shadowed-file.js';
import { dg007DeadGlob } from './dg007-dead-glob.js';
import { dg008Oversize } from './dg008-oversize.js';
import { dg009BrokenLink } from './dg009-broken-link.js';

export const ALL_RULES: Rule[] = [
  dg001MissingPath,
  dg002UnknownScript,
  dg003WrongPackageManager,
  dg004VersionMismatch,
  dg005CrossFileConflict,
  dg006ShadowedFile,
  dg007DeadGlob,
  dg008Oversize,
  dg009BrokenLink,
];

export {
  dg001MissingPath,
  dg002UnknownScript,
  dg003WrongPackageManager,
  dg004VersionMismatch,
  dg005CrossFileConflict,
  dg006ShadowedFile,
  dg007DeadGlob,
  dg008Oversize,
  dg009BrokenLink,
};
