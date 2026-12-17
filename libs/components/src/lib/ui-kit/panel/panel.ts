import {
  AfterViewInit,
  booleanAttribute,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  Renderer2,
} from '@angular/core';

@Component({
  selector: 'ef-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class EfPanel implements AfterViewInit, OnDestroy {
  heading = input('');
  eyebrow = input('');
  padded = input(true, { transform: booleanAttribute });
  accent = input(true, { transform: booleanAttribute });
  tilt = input(false, { transform: booleanAttribute });

  private el = inject(ElementRef);
  private renderer = inject(Renderer2);
  private cleanupFns: (() => void)[] = [];

  constructor() {
    // Snap the panel back at once when tilt is switched off mid-hover.
    effect(() => {
      if (!this.tilt()) {
        const panel = this.el.nativeElement.querySelector('.panel') as HTMLElement | null;
        panel?.style.setProperty('transform', '');
      }
    });
  }

  ngAfterViewInit(): void {
    const host = this.el.nativeElement as HTMLElement;
    const panel = host.querySelector('.panel') as HTMLElement;
    if (!panel) return;

    const onMove = (e: MouseEvent) => {
      if (!this.tilt()) return;
      const rect = panel.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      const max = 4 * Math.min(1, Math.max(0.35, 260 / Math.max(rect.height, 1)));
      const rotateY = -x * max;
      const rotateX = y * max;
      panel.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    };

    const onLeave = () => {
      panel.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
    };

    this.cleanupFns.push(
      this.renderer.listen(host, 'mousemove', onMove),
      this.renderer.listen(host, 'mouseleave', onLeave),
    );
  }

  ngOnDestroy(): void {
    this.cleanupFns.forEach((fn) => fn());
  }
}
