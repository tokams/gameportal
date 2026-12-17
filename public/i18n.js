// The server parses the supported ICU subset once for all clients.
export function translator(bundle,locale) {
  const numbers=new Intl.NumberFormat(locale);
  const plurals=new Intl.PluralRules(locale);
  return function translate(key,values={}) {
    const [ns,id]=key.includes('.') ? key.split('.') : ['shared',key];
    const message=bundle[ns]?.[locale]?.[id];
    if(!message) throw Error('Unknown message '+key);
    function format(nodes,count) {
      return nodes.map(node=>{
        if(node.type===0) return node.value;
        if(node.type===7) return numbers.format(count);
        const value=values[node.value];
        if(node.type===1) {
          if(typeof value!=='string') throw Error('Invalid text argument '+key+'.'+node.value);
          return value;
        }
        if(!Number.isFinite(value)) throw Error('Invalid argument '+key+'.'+node.value);
        if(node.type===2) return numbers.format(value);
        const choices=node.options;
        return format((choices['='+value] ?? choices[plurals.select(value)] ?? choices.other).value,value);
      }).join('');
    }
    return format(message);
  };
}
