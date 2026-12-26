// The pieces shown in the gallery. These are separate from the shop (the shop
// reads the Google Sheet); edit this list to change what stands in the room.
//
//   name    – shown on the pedestal label and the card
//   note    – a short line under the name
//   photo   – the full photograph, in images/gallery (shown when you open a piece)
//   cut     – the cut-out that stands on the pedestal, in images/gallery/cut
//   size    – how tall it stands on the pedestal: 'tall', 'medium' or 'small'
//
// The wall photographs are listed in GALLERY_WALL.

const GALLERY = [
  { id: 'form-01', name: 'Form 01', note: 'Blue-black shoulder, grey flared body', photo: 'g01.jpg', size: 'tall' },
  { id: 'form-02', name: 'Form 02', note: 'Blue crown on a grey double cone', photo: 'g02.jpg', size: 'medium' },
  { id: 'form-03', name: 'Form 03', note: 'Blue fading into white, slender waist', photo: 'g03.jpg', size: 'tall' },
  { id: 'form-04', name: 'Form 04', note: 'Brown cone on a turned foot', photo: 'g04.jpg', size: 'medium' },
  { id: 'form-05', name: 'Form 05', note: 'White column with a yellow band', photo: 'g05.jpg', size: 'tall' },
  { id: 'form-06', name: 'Form 06', note: 'Olive double cone with a yellow line', photo: 'g06.jpg', size: 'small' },
  { id: 'form-07', name: 'Form 07', note: 'Dark spinning-top form', photo: 'g07.jpg', size: 'small' },
  { id: 'form-08', name: 'Form 08', note: 'Dark column with red flecks', photo: 'g08.jpg', size: 'medium' },
  { id: 'form-09', name: 'Form 09', note: 'Teal and red over black, double waist', photo: 'g09.jpg', size: 'tall' },
  { id: 'form-10', name: 'Form 10', note: 'Black flared column with red flecks', photo: 'g10.jpg', size: 'tall' },
  { id: 'form-11', name: 'Form 11', note: 'Pitted black crust over a smooth foot', photo: 'g11.jpg', size: 'small' },
  { id: 'form-12', name: 'Form 12', note: 'Textured bottle on a banded base', photo: 'g12.jpg', size: 'small' },
  { id: 'form-13', name: 'Form 13', note: 'Silver crust, crown and stem', photo: 'g13.jpg', size: 'medium' },
  { id: 'form-14', name: 'Form 14', note: 'Satin black with a lava band', photo: 'g14.jpg', size: 'medium' },
  { id: 'form-15', name: 'Form 15', note: 'Cone with a crusted ridge', photo: 'g15.jpg', size: 'medium' },
].map((p) => ({ ...p, cut: p.photo.replace(/\.jpg$/, '.webp') }));

const GALLERY_WALL = ['wall-1.jpg', 'wall-2.jpg', 'wall-3.jpg', 'wall-4.jpg', 'wall-5.jpg'];
