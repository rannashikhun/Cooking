import React from 'react';
import { Loader } from './ui';

/**
 * Shown only in the rare case that a list has nothing yet: the phone has no
 * copy, the server can't answer and the GitHub copy hasn't arrived. No error
 * message; the app keeps trying on its own and the list fills in by itself.
 */
export function DataError() {
  return <Loader label="রেসিপি সাজানো হচ্ছে..." />;
}
