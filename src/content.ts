import content from './content.json';

// All copy lives in content.json. Importing it here gives every scene
// a typed object, so a missing or misspelled key fails the type check.
export type Content = typeof content;
export default content as Content;
