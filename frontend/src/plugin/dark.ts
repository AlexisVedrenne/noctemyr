import { Dark } from 'quasar'
import session from './localStorage'

// Typage explicite des fonctions
function enable(): void {
  Dark.set(true)
  session.setDark(true)
}

function disable(): void {
  Dark.set(false)
  session.setDark(false)
}

// Typage de l'objet dark
const dark: { enable: () => void; disable: () => void } = {
  enable,
  disable,
}

export default dark
