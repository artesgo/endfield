import { TestBed } from '@angular/core/testing';
import { EssenceService } from './essence.service';

describe('EssenceService', () => {
  it('starts without maps', () => {
    const service = TestBed.configureTestingModule(
      { providers: [ EssenceService ] }
    ).inject(EssenceService);

    expect(service.maps).toEqual([]);
  });
});
