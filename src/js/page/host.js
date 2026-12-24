// Cube Lab runs as a plain web page. Anything the page needs from the place it's hosted goes through here.
// downloads: saves a file with a normal browser download.
window.CubeLabHost = {
  async use(name){
    if (name === 'downloads') return {
      async save({filename, data}){
        const blob = data instanceof Blob ? data : new Blob([data], {type: 'text/plain'});
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    };
    return null;
  }
};
