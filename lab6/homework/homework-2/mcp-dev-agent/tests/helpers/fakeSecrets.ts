// Fake credentials built at runtime, so this repository never contains a literal that looks like a real key
// (and scanning the repo itself stays clean). They only need the right shape for the regex rules.
const rep = (ch: string, n: number) => ch.repeat(n);

export const FAKE = {
  aws: 'AKIA' + 'Q' + rep('7', 15),
  github: 'ghp_' + rep('a1B2', 9),
  google: 'AIza' + 'Sy' + rep('x9', 16) + 'Z',
  stripe: 'sk_' + 'live_' + rep('4eC3', 6),
  mongo: 'mongodb+srv://' + 'admin:' + 'Sup3rS3cret' + '@cluster0.example.mongodb.net/app',
  privateKey: '-----BEGIN ' + 'PRIVATE KEY-----',
  jwt: 'eyJ' + rep('h', 20) + '.eyJ' + rep('p', 20) + '.' + rep('s', 24),
  heroku: 'https://legacy-api' + '.herokuapp.com/v1',
  password: 'hunter2-' + rep('q', 10),
};
