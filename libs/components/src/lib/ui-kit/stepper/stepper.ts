import { booleanAttribute, Component, computed, input, model } from '@angular/core';

@Component({
  selector: 'ef-stepper',
  templateUrl: './stepper.html',
  styleUrl: './stepper.css',
})
export class EfStepper {
  value = model(0);
  min = input(0);
  max = input(Number.MAX_SAFE_INTEGER);
  step = input(1);
  label = input('Value');
  disabled = input(false, { transform: booleanAttribute });

  readonly atMin = computed(() => this.value() <= this.min());
  readonly atMax = computed(() => this.value() >= this.max());

  increment() {
    if (!this.disabled() && !this.atMax()) {
      this.value.set(Math.min(this.max(), this.value() + this.step()));
    }
  }

  decrement() {
    if (!this.disabled() && !this.atMin()) {
      this.value.set(Math.max(this.min(), this.value() - this.step()));
    }
  }
}
