const common = { warranty: '2 años en instalación', excludes: 'Adecuaciones al techo' };

export const demoQuotes = Object.freeze([
  Object.freeze({ ...common, id: 'solar-loma', name: 'Solar Loma', totalMxn: 72000, weeks: 5, includesCfe: false, excludes: 'Gestión y trámite con CFE' }),
  Object.freeze({ ...common, id: 'voltio-verde', name: 'Voltio Verde', totalMxn: 79000, weeks: 4, includesCfe: true }),
  Object.freeze({ ...common, id: 'estudio-casa-solar', name: 'Estudio Casa Solar', totalMxn: 84000, weeks: 3, includesCfe: true }),
]);
