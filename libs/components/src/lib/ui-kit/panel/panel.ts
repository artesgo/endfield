import { booleanAttribute, Component, ElementRef, inject, input, OnDestroy, Renderer2 } from '@angular/core';

@Component({
  selector: 'ef-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class EfPanel implements OnDestroy {
  heading = input('');
  eyebrow = input('');
  padded = input(true, { transform: booleanAttribute });
  accent = input(true, { transform: booleanAttribute });

  private el = inject(ElementRef);
  private renderer = inject(Renderer2);
  private cleanupFns: (() => void)[] = [];

  constructor() {
    const host = this.el.nativeElement as HTMLElement;
    const panel = host.querySelector('.panel') as HTMLElement;
    if (!panel) return;

    // Track mouse position and apply 3D tilt
    const onMove = (e: MouseEvent) => {
      const rect = panel.getBoundingClientRect();
      // Normalize cursor position to -1..1 from center
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      // Tilt towards cursor: max 8 degrees
      const rotateY = x * 8;
      const rotateX = -y * 8;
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
