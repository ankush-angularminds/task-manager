import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideStore } from '@ngxs/store';
import { withNgxsLoggerPlugin } from '@ngxs/logger-plugin';
import { withNgxsReduxDevtoolsPlugin } from '@ngxs/devtools-plugin';
import { FormsModule } from '@angular/forms';

import { routes } from './app.routes';
import { TaskState } from './state/task.state';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideStore([TaskState], {
      developmentMode: true,
    }),
    withNgxsLoggerPlugin(),
    withNgxsReduxDevtoolsPlugin(),
    FormsModule,
  ],
};
