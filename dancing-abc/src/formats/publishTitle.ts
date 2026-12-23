// The YouTube title a format offers for a video: its opening words, what tells it from the others (a song's videos differ
// by their letter set), then the closing words when YouTube's 100 characters leave room for them.
const MAX = 100;

export function publishTitle(name: string, about: string, closing: string): string {
  const title = `${name} | ${about}`;
  const whole = `${title} | ${closing}`;
  return whole.length <= MAX ? whole : title.slice(0, MAX);
}
