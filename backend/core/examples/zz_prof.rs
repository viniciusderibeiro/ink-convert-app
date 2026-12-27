#![allow(clippy::unwrap_used)]
use inkconvert_core::document::*;
use inkconvert_core::{
    ConvertOptions, device_profile::x4_classic, imaging, pagination, progress::CancelToken,
};
use std::time::Instant;
fn main() {
    let t = "Casa livro tempo mundo vida palavra homem cidade noite caminho porta janela grande pequeno. ".repeat(8);
    let doc = FlowDocument {
        blocks: (0..400).map(|_| Block::Paragraph(t.clone())).collect(),
        ..Default::default()
    };
    let o = ConvertOptions::default();
    let p = x4_classic();
    let mut s = pagination::paginate(&doc, &p, &o, &CancelToken::new()).unwrap();
    let h = RenderHint {
        max_width: 1600,
        max_height: 1600,
    };
    let n = 60;
    let mut im = o.image;
    im.crop_margins = false;
    let a = Instant::now();
    let v: Vec<_> = (0..n).map(|i| s.render_page(i, h).unwrap()).collect();
    println!(
        "render {:?}/pag {:?}",
        a.elapsed() / n as u32,
        v[0].dimensions()
    );
    let depth = o.effective_depth();
    let run = |l: &str, im: &imaging::ImageOptions| {
        let a = Instant::now();
        for g in &v {
            std::hint::black_box(imaging::process(g, p.width, p.height, depth, im, 1));
        }
        println!("process {l} {:?}/pag", a.elapsed() / n as u32);
    };
    run("completo", &im);
    let mut x = im;
    x.enhance = false;
    run("sem realce", &x);
    let mut x = im;
    x.sharpen = 0.0;
    run("sem nitidez", &x);
    let mut x = im;
    x.dither = false;
    run("sem pontilhamento", &x);
}
