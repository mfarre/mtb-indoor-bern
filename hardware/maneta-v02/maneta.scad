// Maneta per al simulador MTB | mm | OpenSCAD 2021.01+
// F5 per explorar el conjunt. Cada STL s'exporta en orientació d'impressió.
peca = "conjunt"; // [conjunt,base,palanca,guia,tapa,sella,prova]
costat = "dreta"; // [dreta,esquerra]
angle = 8;        // [0:1:22]
explode = 0;      // [0:1:12]
amplada_sella = 24; // llarg del suport al llarg del tub
diam_imant = 6;
gruix_imant = 2.5;
joc_radial = 0.15; // per costat, al pivot
altura_espai_sensor = 5.4; // de la guia al sostre interior
radi_dit = 55;   // distància aproximada pivot-centre de l'índex
$fn = 72;
eps = 0.02;
bar_y = -45;

altura_base = 4.5;
z_pal = 4.85;
gruix_pal = 7;
z_guia = 12.15;
gruix_guia = 4;
z_tapa = z_guia + gruix_guia;
limit = 22;
pilars = [[-16,-11],[-16,11]];
ancora = [24,21];

module disc(p,r){ translate(p) circle(r=r); }
module tram(a,ra,b,rb){ hull(){ disc(a,ra); disc(b,rb); } }
module cil(p,z,h,d){ translate([p[0],p[1],z]) cylinder(h=h,d=d); }
module cos2d(){
    // Platina de 28 x 40 amb quatre cantonades arrodonides.
    hull(){ for(x=[-11,11],y=[bar_y-17,bar_y+17]) disc([x,y],3); }
    tram([0,bar_y+14],6.5,[0,0],9);
    for(p=pilars) tram([0,0],9,p,4.9);
    tram([0,0],9,[12,0],3.8);
    tram([-16,11],4.9,ancora,5.0);
    tram([0,-18],7,[29,-21],5);
}
module base(){
    difference(){
        union(){
            linear_extrude(altura_base) cos2d();
            for(p=pilars) cil(p,altura_base-eps,z_guia-altura_base+eps,9);
            cil(ancora,altura_base-eps,z_pal+gruix_pal-altura_base+eps,9.2);
            // Paret posterior per al topall de goma. Cara frontal y = -19.
            translate([23.5,-23.5,altura_base-eps]) cube([10,4.5,7.5]);
        }
        // Dues brides independents travessen quatre ranures arrodonides.
        for(x=[-7.4,7.4], y=[bar_y-15.5,bar_y+15.5])
            translate([x,y,-eps]) linear_extrude(altura_base+2*eps)
                hull(){ for(dx=[-2,2]) disc([dx,0],1.7); }
        // Allotjament inferior de la llengüeta de la sella. Els extrems la centren.
        translate([-amplada_sella/2-0.3,bar_y-2.3,-eps])
            cube([amplada_sella+0.6,4.6,1.7+eps]);
        cil([0,0],-eps,altura_base+2*eps,4.05);
        cil([12,0],-eps,altura_base+2*eps,3.05);
        for(p=pilars) cil(p,2,z_guia,2.65);
        cil(ancora,2,14,2.65);
    }
}
module escletxa(){
    for(a=[0:2:limit-2]) hull()
        for(b=[a,a+2]) disc([12*cos(b),12*sin(b)],1.68);
}
module palanca(){
    difference(){
        union(){
            linear_extrude(gruix_pal) union(){
                tram([0,0],8.0,[12,2.6],5.8);
                tram([11,2.6],5.8,[24,0],4.8);
                tram([24,0],4.8,[radi_dit-9,0.8],3.8);
                tram([radi_dit-9,0.8],3.8,[radi_dit,2.5],4.5);
                tram([radi_dit,2.5],4.5,[radi_dit+5,5.1],3.2);
            }
            cil([0,0],gruix_pal-eps,4.8+eps,10);
        }
        cil([0,0],-eps,6.05+eps,4+2*joc_radial);
        cil([0,0],gruix_pal+4.8-gruix_imant,gruix_imant+eps,diam_imant+0.18);
        translate([0,0,-eps]) linear_extrude(gruix_pal+2*eps) escletxa();
        cil([24,0],0.55,gruix_pal,2.65);
    }
}
module guia(){
    difference(){
        linear_extrude(gruix_guia) hull(){
            for(p=pilars) disc(p,4.5);
            disc([0,0],8.4);
        }
        cil([0,0],-eps,gruix_guia+2*eps,10+2*joc_radial);
        for(p=pilars) cil(p,-eps,gruix_guia+2*eps,3.35);
    }
}
module tapa(){
    difference(){
        union(){
            translate([0,0,altura_espai_sensor]) linear_extrude(3) hull(){
                for(p=pilars) disc(p,4.5);
                for(x=[-10.2,10.2],y=[-10.2,10.2]) disc([x,y],3.1);
            }
            for(p=pilars) cil(p,0,altura_espai_sensor+eps,8);
        }
        for(p=pilars) cil(p,-eps,altura_espai_sensor+3+2*eps,3.35);
        // Finestreta per centrar la placa: fer coincidir l'eix amb el centre del xip.
        cil([0,0],altura_espai_sensor-eps,3+2*eps,3);
    }
}
// Secció en coordenades [transversal al tub, alçada]. La V mira el tub.
module seccio_sella(){
    polygon([[-12.5,0],[-2,0],[-2,1.4],[2,1.4],[2,0],[12.5,0],
             [12.5,-8.8],[11.7,-9.2],[0,-3],[-11.7,-9.2],[-12.5,-8.8]]);
}
module sella_impressio(){ linear_extrude(amplada_sella) seccio_sella(); }
module sella_muntada(){
    translate([-amplada_sella/2,bar_y,0]) rotate([90,0,90]) sella_impressio();
}
module volandera(p,z,d=7){color("silver")difference(){cil(p,z,0.7,d);cil(p,z-eps,0.8,3.2);}}
module maquinari(a){
    color("goldenrod"){cil([0,0],0,10,4);cil([12,0],0,10,3);}
    color("dimgray") rotate([0,0,-a]) cil([0,0],z_pal+gruix_pal+4.8-gruix_imant,gruix_imant,diam_imant);
    // Goma abans de comprimir; indicada només al dibuix del muntatge.
    color("sienna") translate([24,-19,5.3]) cube([9,6,5.5]);
    color("darkgreen") translate([-11.5,-11.5,z_tapa+altura_espai_sensor-2.0]) cube([23,23,1.6]);
}
module conjunt(a,e){
    color("slategray") base();
    color("peru") translate([0,0,z_pal+e]) rotate([0,0,-a]) palanca();
    color("silver") translate([0,0,z_guia+2*e]) guia();
    color("steelblue") translate([0,0,z_tapa+3*e]) tapa();
    color("gray") translate([0,0,-e]) sella_muntada();
    if(e==0) maquinari(a);
}
module prova(){
    // Només contactes entre plàstics fixos i palanca. Buit = normal.
    intersection(){
        translate([0,0,z_pal]) rotate([0,0,-angle]) palanca();
        union(){base(); translate([0,0,z_guia]) guia(); translate([0,0,z_tapa]) tapa();}
    }
}
module model(){
    if(peca=="base") base();
    else if(peca=="palanca") palanca();
    else if(peca=="guia") guia();
    else if(peca=="tapa") translate([0,0,altura_espai_sensor+3]) rotate([180,0,0]) tapa();
    else if(peca=="sella") sella_impressio();
    else if(peca=="prova") prova();
    else conjunt(angle,explode);
}
if(costat=="esquerra") mirror([1,0,0]) model(); else model();
