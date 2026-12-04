import { describe, it, expect } from 'vitest';
import { installModeFor, shouldShowInstallNotice } from './install-mode';

describe('installModeFor', () => {
  it('instalada manda sobre todo lo demás', () => {
    expect(installModeFor({ standalone: true, ios: true, canPrompt: true })).toBe('installed');
  });

  it('con el evento del navegador, botón de instalar', () => {
    expect(installModeFor({ standalone: false, ios: false, canPrompt: true })).toBe('prompt');
  });

  it('en iPhone, el gesto de Compartir', () => {
    expect(installModeFor({ standalone: false, ios: true, canPrompt: false })).toBe('ios');
  });

  it('sin evento y fuera de iPhone, a mano desde el menú', () => {
    expect(installModeFor({ standalone: false, ios: false, canPrompt: false })).toBe('manual');
  });
});

describe('shouldShowInstallNotice', () => {
  it('sale la primera vez si hay algo concreto que hacer', () => {
    expect(shouldShowInstallNotice({ mode: 'prompt', seen: false })).toBe(true);
    expect(shouldShowInstallNotice({ mode: 'ios', seen: false })).toBe(true);
  });

  it('una vez visto, no vuelve', () => {
    expect(shouldShowInstallNotice({ mode: 'prompt', seen: true })).toBe(false);
    expect(shouldShowInstallNotice({ mode: 'ios', seen: true })).toBe(false);
  });

  it('instalada o sin instrucción clara, no sale', () => {
    expect(shouldShowInstallNotice({ mode: 'installed', seen: false })).toBe(false);
    expect(shouldShowInstallNotice({ mode: 'manual', seen: false })).toBe(false);
  });
});
