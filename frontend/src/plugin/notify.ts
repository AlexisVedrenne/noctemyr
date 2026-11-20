import { Notify } from 'quasar';

const timeOut = 3500;
const progress = true;
const position:
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'center' = 'top-right';

function baseNotify({
  message,
  color,
  icon,
  timeout = timeOut,
}: {
  message: string;
  color: string;
  icon: string;
  timeout?: number;
}): void {
  Notify.create({
    message,
    color,
    icon,
    position,
    progress,
    timeout,
    // Every message can be dismissed; errors stay long enough to be read.
    actions: [{ icon: 'close', color: 'white', round: true, dense: true, 'aria-label': 'Fermer' }],
    textColor: 'white',
    classes: 'notify-card shadow-10 text-body2',
    html: false,
  });
}

/* Variantes */
function errorNotify(message: string): void {
  baseNotify({ message, color: 'negative', icon: 'error', timeout: 9000 });
}

function doneNotify(message: string): void {
  baseNotify({ message, color: 'positive', icon: 'check_circle' });
}

function warningNotify(message: string): void {
  baseNotify({ message, color: 'warning', icon: 'warning' });
}

function infoNotify(message: string): void {
  baseNotify({ message, color: 'accent', icon: 'info' });
}

export default { errorNotify, doneNotify, warningNotify, infoNotify };
