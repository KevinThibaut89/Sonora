// Entry point of the add-on's sidebar panel (served by sonora-server, also behind HA ingress).
import { ServerSource } from './server-source';
import './ui/app';

const app = document.querySelector('sonora-app')!;
app.source = new ServerSource();
