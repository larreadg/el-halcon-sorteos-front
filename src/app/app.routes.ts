import { Routes } from '@angular/router';
import { Step0Component } from './pages/step-0/step-0.component';
import { Step1Component } from './pages/step-1/step-1.component';
import { Step2Component } from './pages/step-2/step-2.component';
import { Step3Component } from './pages/step-3/step-3.component';
import { Step4Component } from './pages/step-4/step-4.component';

export const routes: Routes = [
  { path: '',       redirectTo: 'step-0', pathMatch: 'full' },
  { path: 'step-0', component: Step0Component },
  { path: 'step-1', component: Step1Component },
  { path: 'step-2', component: Step2Component },
  { path: 'step-3', component: Step3Component },
  { path: 'step-4', component: Step4Component },
  { path: '**',     redirectTo: 'step-0' },
];
