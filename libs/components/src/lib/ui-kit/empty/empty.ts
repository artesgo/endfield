import { Component, input } from '@angular/core';

@Component({
  selector: 'ef-empty',
  templateUrl: './empty.html',
  styleUrl: './empty.css',
})
export class EfEmpty {
  title = input('Nothing here');
  message = input('');
}
