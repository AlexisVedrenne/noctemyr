import { Loading, QSpinnerGrid } from 'quasar';

// Fonction pour afficher le chargement
function showLoading(message: string): void {
  Loading.show({
    spinner: QSpinnerGrid,
    message,
    backgroundColor: 'rgba(35, 20, 10, 0.85)',
    spinnerColor: '#e55b13',
    messageColor: '#f3e6d2',
    spinnerSize: 80,
    html: true,
    customClass: 'loading-custom',
  });
}

// Fonction pour masquer le chargement
function hideLoading(): void {
  Loading.hide();
}

const loading = {
  showLoading,
  hideLoading,
};

export default loading;
