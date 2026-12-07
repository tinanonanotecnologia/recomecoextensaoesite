function records(value, required, optional = []) {
  if (!Array.isArray(value)) throw new Error('Lista inválida')
  return value.map((record) => {
    if (!record || required.some((field) => typeof record[field] !== 'string')) throw new Error('Cadastro inválido')
    return Object.fromEntries([...required, ...optional].filter((field) => Object.hasOwn(record, field)).map((field) => [field, record[field]]))
  })
}

export function directoryOf(value) {
  if (typeof value?.message !== 'string' || typeof value.messageDate !== 'string') throw new Error('Mensagem inválida')
  if (!Array.isArray(value.clinics)) throw new Error('Lista de clínicas inválida')
  const clinics = records(value.clinics.filter((clinic) => clinic?.approved === true), ['id', 'name', 'city', 'state', 'type', 'address', 'phone', 'hours', 'about'], ['photo', 'sample', 'stats'])
    .map(({ stats, ...record }) => ({
      ...record,
      approved: true,
      stats: stats && Number.isFinite(stats.voluntary) && Number.isFinite(stats.involuntary) && Array.isArray(stats.shares)
        ? { voluntary: stats.voluntary, involuntary: stats.involuntary, shares: stats.shares.filter(Number.isFinite) }
        : undefined,
    }))
  return {
    clinics,
    groups: records(value.groups, ['id', 'name', 'network', 'url', 'about']),
    professionals: records(value.professionals, ['id', 'name', 'specialty', 'registry', 'phone', 'website', 'about'], ['sample']),
    catalog: records(value.catalog, ['id', 'name', 'category'], ['aliases', 'icon']),
    message: value.message,
    messageDate: value.messageDate,
    messages: records(value.messages, ['text', 'date']),
  }
}


