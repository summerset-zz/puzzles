import { mount } from './ui/shell';

const host = document.getElementById('app');
if (host) {
  mount(host, {
    pack: { preset: 'cross-8x8', showAscii: true },
    lights: { preset: 'classic-5x5', showAscii: true },
    flowers: { preset: 'intro-5x5', showAscii: true },
    pipes: { preset: 'classic-7x9', showAscii: true },
  });
}
