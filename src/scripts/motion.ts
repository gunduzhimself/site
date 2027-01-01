const processedImages = new WeakSet<HTMLImageElement>();

function animateLoadedImage(image: HTMLImageElement) {
  if (processedImages.has(image)) return;
  processedImages.add(image);

  if (image.complete) {
    if (image.naturalWidth > 0) image.classList.add("motion-image-enter");
    return;
  }

  image.addEventListener(
    "load",
    () => image.classList.add("motion-image-enter"),
    { once: true }
  );
}

function animatePageImages() {
  document.querySelectorAll("img").forEach(image => animateLoadedImage(image));
}

animatePageImages();
document.addEventListener("astro:page-load", animatePageImages);
