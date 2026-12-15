import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { InactividadComponent } from './components/inactividad/inactividad.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, InactividadComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {}
