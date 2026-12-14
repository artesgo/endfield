import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { EfSwitch } from '../ui-kit/switch/switch';
import { IPrimary, ISecondary, ISkill } from './essence-model';
import { essenceMaps } from './maps';
import { IWeapon, weapons } from './weapons';

@Component({
  selector: 'ef-essence',
  imports: [FormsModule, NgOptimizedImage, EfSwitch],
  templateUrl: './essence.html',
  styleUrl: './essence.css',
})
export class Essence {
  private router = inject(Router);

  maps = signal(essenceMaps);
  weapons = signal(weapons);
  primaries = signal<IPrimary[]>(['agi', 'str', 'int', 'will', 'main']);
  secondaries = signal<ISecondary[]>([
    'attack boost',
    'hp boost',
    'physical dmg boost',
    'heat dmg boost',
    'electric dmg boost',
    'cryo dmg boost',
    'nature dmg boost',
    'critical rate boost',
    'arts intensity boost',
    'ultimate gain boost',
    'arts dmg boost',
    'treatment efficiency boost',
  ]);
  skills = signal<ISkill[]>([
    'assault',
    'suppression',
    'pursuit',
    'crusher',
    'inspiring',
    'combative',
    'brutality',
    'infliction',
    'medicant',
    'fracture',
    'detonate',
    'twilight',
    'flow',
    'efficacy',
  ]);
  hideFives = signal(false);
  hideClaimed = signal(false);
  showAll = signal(false);
  selectedPrimaries = signal<IPrimary[]>([]);
  selectedSecondary = signal<ISecondary | null>(null);
  selectedSkill = signal<ISkill | null>(null);
  atLimit = computed(() => this.selectedPrimaries().length >= 3);
  searchTerm = signal('');
  private claimTick = signal(0);

  weaponMap = computed(() => {
    const maps = this.maps();
    return maps.map((map) => {
      const mapWeapons = this.weapons()
        .filter((weapon) => map.map.secondaries.includes(weapon.secondary))
        .filter((weapon) => map.map.skills.includes(weapon.skill))
        .filter((weapon) => this.matches(weapon));

      return {
        ...map,
        weapons: mapWeapons,
      };
    });
  });

  allWeapons = computed(() =>
    this.weapons()
      .filter((weapon) => this.matches(weapon))
      .map((weapon) => ({
        ...weapon,
        maps: this.maps()
          .filter((map) => map.map.secondaries.includes(weapon.secondary) && map.map.skills.includes(weapon.skill))
          .map((map) => map.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  private matches(weapon: IWeapon) {
    const secondary = this.selectedSecondary();
    const skill = this.selectedSkill();
    // localStorage is not reactive; claimTick makes the computed recompute after add/subtract.
    this.claimTick();
    // shortcut: filters by skill/secondary only, ignoring map primaries, matching the per-map table behaviour.
    return (
      (!secondary || weapon.secondary === secondary) &&
      (!skill || weapon.skill === skill) &&
      (!this.hideFives() || weapon.star !== 5) &&
      (!this.hideClaimed() || this.storageCount(weapon.name) === 0) &&
      (!this.searchTerm() || weapon.name.toLowerCase().includes(this.searchTerm().toLowerCase()))
    );
  }

  navigate(path: string) {
    this.router.navigate([path]);
  }

  add(name: string) {
    try {
      const count = localStorage.getItem(name);
      localStorage.setItem(name, count ? (Number.parseInt(count) + 1).toString() : '1');
      this.claimTick.update((tick) => tick + 1);
    } catch (e) {
      this.noop(e);
    }
  }

  subtract(name: string) {
    try {
      const count = localStorage.getItem(name);
      if (count && Number.parseInt(count) > 0) {
        localStorage.setItem(name, (Number.parseInt(count) - 1).toString());
        this.claimTick.update((tick) => tick + 1);
      }
    } catch (e) {
      this.noop(e);
    }
  }

  storageCount(name: string) {
    try {
      return Number.parseInt(localStorage.getItem(name) ?? '0');
    } catch (e) {
      this.noop(e);
      return 0;
    }
  }

  noop(event: unknown) {
    return event;
  }
}
