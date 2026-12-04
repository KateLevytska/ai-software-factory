# Post-hoc sensitivity check (not part of any run): prerender only /login of an Angular 22 product
# with @angular/ssr (outputMode "static"); every other route stays client-rendered, with hydration.
# usage: python3 add-prerender-login.py <frontend root>
import json,os,re,sys
fe=sys.argv[1]; app=os.path.join(fe,'src/app')
def w(p,s): open(os.path.join(fe,p),'w').write(s)
w('src/main.server.ts',"""import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { config } from './app/app.config.server';

const bootstrap = (context: BootstrapContext) => bootstrapApplication(App, config, context);

export default bootstrap;
""")
w('src/app/app.config.server.ts',"""import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes))],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
""")
w('src/app/app.routes.server.ts',"""import { RenderMode, ServerRoute } from '@angular/ssr';

/** Only the sign-in page is prerendered; every other page renders in the browser as before. */
export const serverRoutes: ServerRoute[] = [
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
""")
cfg=os.path.join(app,'app.config.ts'); s=open(cfg).read()
if 'provideClientHydration' not in s:
  s="import { provideClientHydration, withEventReplay } from '@angular/platform-browser';\n"+s
  s=s.replace('providers: [','providers: [\n    provideClientHydration(withEventReplay()),',1)
  open(cfg,'w').write(s)
aj=os.path.join(fe,'angular.json'); a=json.load(open(aj))
for p in a['projects'].values():
  o=p['architect']['build']['options']; o['server']='src/main.server.ts'; o['outputMode']='static'
json.dump(a,open(aj,'w'),indent=2)
print('prerender of /login added')
