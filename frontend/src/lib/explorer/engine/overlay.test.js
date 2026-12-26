// The "zoom into ..." buttons outlive the place they were made for, so their listeners must hold no marker (and so no scene): step
// mob-3. There is no DOM in the test run; a stand-in with what updateLabels touches is enough.
import { describe, it, expect, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { createOverlay } from './overlay.js';

const element = () => ({ style: {}, listeners: {}, children: [], appendChild(k) { this.children.push(k); }, setAttribute() {}, addEventListener(t, fn) { this.listeners[t] = fn; } });

afterEach(() => vi.unstubAllGlobals());

describe('the "zoom into" buttons', () => {
  it('work from the child id with the marker gone', () => {
    vi.stubGlobal('document', { createElement: element, createElementNS: element });
    const goTo = vi.fn(), container = element();
    const marker = { child: { id: 'brain', name: 'Brain' }, sprite: { position: new THREE.Vector3() } };
    let inst = { markers: [marker] };
    const c = { container, canvas: {}, camera: new THREE.PerspectiveCamera(), controls: {}, size: { w: 800, h: 600 }, mainInstance: () => inst, goTo };
    createOverlay(c);
    c.updateLabels(false);
    const button = container.children[0].children.find(el => el.listeners.click);
    expect(button).toBeTruthy();
    // the place goes: the marker is emptied, as a disposed scene's would be let go
    marker.child = null;
    marker.sprite = null;
    inst = { markers: [] };
    button.listeners.click({ stopPropagation() {} });
    expect(goTo).toHaveBeenCalledWith('brain');
  });
});
