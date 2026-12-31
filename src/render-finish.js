// Distinguish an ordinary direct render from a requested finish that failed.
export function renderFinish(requested, attempted, succeeded) {
 return succeeded ? 'magazine' : requested && attempted ? 'fallback' : 'natural';
}
