import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { Step0Component } from './pages/sorteos/step-0/step-0.component';
import { Step1Component } from './pages/sorteos/step-1/step-1.component';
import { Step2Component } from './pages/sorteos/step-2/step-2.component';
import { Step3Component } from './pages/sorteos/step-3/step-3.component';
import { Step4Component } from './pages/sorteos/step-4/step-4.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  {
    path: 'sorteos',
    children: [
      { path: '',       redirectTo: 'step-0', pathMatch: 'full' },
      { path: 'step-0', component: Step0Component },
      { path: 'step-1', component: Step1Component },
      { path: 'step-2', component: Step2Component },
      { path: 'step-3', component: Step3Component },
      { path: 'step-4', component: Step4Component },
    ],
  },
  {
    path: 'turnos',
    children: [
      // Diferidas: pantallas del personal, no del kiosco; no suman al bundle inicial.
      { path: 'pcs', loadComponent: () => import('./pages/turnos/pcs/pcs.component').then(m => m.PcsComponent) },
      { path: 'atender', loadComponent: () => import('./pages/turnos/atender/atender.component').then(m => m.AtenderComponent) },
    ],
  },
  // TV del local: turnos llamados y promociones.
  { path: 'pantalla', loadComponent: () => import('./pages/pantalla/pantalla.component').then(m => m.PantallaComponent) },
  { path: '**',     redirectTo: '' },
];
