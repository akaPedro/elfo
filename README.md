# Elfo Tattoo

Site feito em HTML, CSS e JavaScript puros. Não tem instalação nem build: o que está na pasta é o que vai pro ar.

## Ver o site

```
python -m http.server 8080
```

- No computador: http://localhost:8080
- No celular, no mesmo Wi-Fi: `http://IP-DO-COMPUTADOR:8080` (o `ipconfig` mostra o IP)

Abrir o `index.html` com dois cliques também funciona, só que a agulha roda numa versão mais simples.

## Trocar o número do WhatsApp

Muda em dois lugares: `ZAP`, no começo de `js/ficha.js`, e os links `wa.me` do `index.html`. Depois roda `node --test`, que avisa se algum ficou diferente.

## Colocar um trabalho novo

1. Põe a foto em `tools/originais/nome.jpg`.
2. Em `tools/decalque.py`, adiciona uma linha em `OBRAS` com o contorno da tatuagem (pontos em pixels da foto).
3. Gera as imagens e o decalque roxo:

   ```
   pip install opencv-python-headless numpy
   python tools/decalque.py nome
   ```

4. No `index.html`, copia um bloco `<a class="obra o-...">` e troca nome, textos, link e tamanho. Foto larga ganha também uma versão `-m` (1100w) pro celular.
5. No `css/site.css`, em "parede", dá um lugar pra `.o-nome`: o padrão já serve no celular, no computador precisa do `grid-area`.

## Publicar

Sobe `index.html`, `css`, `js`, `fonts` e `img` em qualquer hospedagem de site estático.

- `tools/` e `tests/` não precisam subir.
- `tools/originais/memento.jpg` não está no repositório (veja o `.gitignore`): a foto inteira mostra o rosto de um cliente, que no site aparece escurecido. Guarda uma cópia, sem ela não dá pra gerar essa imagem de novo.
- O endereço `https://elfotinta.netlify.app` está no `index.html`, em `og:image` e no `ld+json`. Se o site for pra outro, troca nos dois: com o endereço errado o link não mostra imagem quando alguém manda no WhatsApp.
