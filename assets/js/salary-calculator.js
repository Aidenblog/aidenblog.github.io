/* 2026 월급 실수령액 & 4대보험·소득세 계산기 (한국어 웹앱)
 * 근거:
 *  - 국민연금: 국민연금법 제88조·부칙(2025년 개정, 2026년 9.5%·근로자 4.75%), 기준소득월액 2026.7~2027.6 하한 41만 원·상한 659만 원(보건복지부고시 제2026-31호)
 *  - 건강보험: 2026년 보험료율 7.19%(근로자 3.595%) (보건복지부 2025.8.28 결정)
 *  - 장기요양보험: 2026년 0.9448%(건강보험료 대비 13.14%) (보건복지부 2025.11.4 보도자료)
 *  - 고용보험: 실업급여 1.8%(근로자 0.9%) (고용보험법 시행령 제12조)
 *  - 근로소득세: 2026.3.1. 시행 근로소득 간이세액표(소득세법 시행령 별표 2, 2026.2.27. 개정) + 자녀 공제
 *  - 지방소득세: 소득세의 10%
 * 2026년 기준의 간이 추정치입니다. 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 2026년 근로소득 간이세액표 (월급여 1,060천원~10,000천원, 588행 × 공제대상가족 1~11명) ----------
  // 값은 base36으로 압축 저장. 행 구간은 1,060천원부터 5천원(1,500 미만)·10천원(3,000 미만)·20천원(10,000 미만) 간격.
  var TABLE_RAW = "sw,0,0,0,0,0,0,0,0,0,0;uu,0,0,0,0,0,0,0,0,0,0;ws,0,0,0,0,0,0,0,0,0,0;yq,0,0,0,0,0,0,0,0,0,0;10o,0,0,0,0,0,0,0,0,0,0;12m,0,0,0,0,0,0,0,0,0,0;14k,0,0,0,0,0,0,0,0,0,0;16i,0,0,0,0,0,0,0,0,0,0;18g,0,0,0,0,0,0,0,0,0,0;1ae,0,0,0,0,0,0,0,0,0,0;1cc,0,0,0,0,0,0,0,0,0,0;1ea,0,0,0,0,0,0,0,0,0,0;1g8,0,0,0,0,0,0,0,0,0,0;1i6,0,0,0,0,0,0,0,0,0,0;1k4,0,0,0,0,0,0,0,0,0,0;1m2,0,0,0,0,0,0,0,0,0,0;1o0,0,0,0,0,0,0,0,0,0,0;1py,0,0,0,0,0,0,0,0,0,0;1rw,0,0,0,0,0,0,0,0,0,0;1tu,0,0,0,0,0,0,0,0,0,0;1vs,0,0,0,0,0,0,0,0,0,0;1xg,0,0,0,0,0,0,0,0,0,0;1ze,0,0,0,0,0,0,0,0,0,0;21c,0,0,0,0,0,0,0,0,0,0;23a,0,0,0,0,0,0,0,0,0,0;258,0,0,0,0,0,0,0,0,0,0;276,0,0,0,0,0,0,0,0,0,0;294,0,0,0,0,0,0,0,0,0,0;2b2,0,0,0,0,0,0,0,0,0,0;2d0,0,0,0,0,0,0,0,0,0,0;2ey,0,0,0,0,0,0,0,0,0,0;2gw,0,0,0,0,0,0,0,0,0,0;2iu,0,0,0,0,0,0,0,0,0,0;2ks,0,0,0,0,0,0,0,0,0,0;2mq,0,0,0,0,0,0,0,0,0,0;2oo,0,0,0,0,0,0,0,0,0,0;2qm,0,0,0,0,0,0,0,0,0,0;2sk,0,0,0,0,0,0,0,0,0,0;2us,0,0,0,0,0,0,0,0,0,0;2xu,0,0,0,0,0,0,0,0,0,0;30m,0,0,0,0,0,0,0,0,0,0;33e,0,0,0,0,0,0,0,0,0,0;36g,0,0,0,0,0,0,0,0,0,0;398,0,0,0,0,0,0,0,0,0,0;3c0,0,0,0,0,0,0,0,0,0,0;3f2,0,0,0,0,0,0,0,0,0,0;3hu,0,0,0,0,0,0,0,0,0,0;3km,0,0,0,0,0,0,0,0,0,0;3no,0,0,0,0,0,0,0,0,0,0;3qg,0,0,0,0,0,0,0,0,0,0;3t8,0,0,0,0,0,0,0,0,0,0;3wa,0,0,0,0,0,0,0,0,0,0;3z2,0,0,0,0,0,0,0,0,0,0;41u,0,0,0,0,0,0,0,0,0,0;44w,0,0,0,0,0,0,0,0,0,0;47o,0,0,0,0,0,0,0,0,0,0;4ag,tg,0,0,0,0,0,0,0,0,0;4di,wi,0,0,0,0,0,0,0,0,0;4ga,za,0,0,0,0,0,0,0,0,0;4j2,122,0,0,0,0,0,0,0,0,0;4m4,154,0,0,0,0,0,0,0,0,0;4ow,17w,0,0,0,0,0,0,0,0,0;4ro,1ao,0,0,0,0,0,0,0,0,0;4uq,1dq,0,0,0,0,0,0,0,0,0;4xi,1gi,0,0,0,0,0,0,0,0,0;50a,1ja,0,0,0,0,0,0,0,0,0;53c,1mc,0,0,0,0,0,0,0,0,0;564,1p4,0,0,0,0,0,0,0,0,0;58w,1rw,0,0,0,0,0,0,0,0,0;5by,1uy,0,0,0,0,0,0,0,0,0;5eq,1xq,0,0,0,0,0,0,0,0,0;5hi,20i,0,0,0,0,0,0,0,0,0;5ka,23a,0,0,0,0,0,0,0,0,0;5nc,26c,0,0,0,0,0,0,0,0,0;5q4,294,0,0,0,0,0,0,0,0,0;5sw,2bw,0,0,0,0,0,0,0,0,0;5vy,2ey,0,0,0,0,0,0,0,0,0;5yq,2hq,0,0,0,0,0,0,0,0,0;61i,2ki,0,0,0,0,0,0,0,0,0;64k,2nk,0,0,0,0,0,0,0,0,0;67c,2qc,0,0,0,0,0,0,0,0,0;6a4,2t4,0,0,0,0,0,0,0,0,0;6d6,2w6,0,0,0,0,0,0,0,0,0;6fy,2yy,0,0,0,0,0,0,0,0,0;6iq,31q,0,0,0,0,0,0,0,0,0;6ls,34s,0,0,0,0,0,0,0,0,0;6ok,37k,0,0,0,0,0,0,0,0,0;6rc,3ac,0,0,0,0,0,0,0,0,0;6vs,3es,0,0,0,0,0,0,0,0,0;71c,3kc,0,0,0,0,0,0,0,0,0;776,3q6,0,0,0,0,0,0,0,0,0;7d0,3w0,0,0,0,0,0,0,0,0,0;7ik,41k,0,0,0,0,0,0,0,0,0;7oe,47e,0,0,0,0,0,0,0,0,0;7u8,4d8,0,0,0,0,0,0,0,0,0;7zs,4is,0,0,0,0,0,0,0,0,0;85m,4om,0,0,0,0,0,0,0,0,0;8bg,4ug,0,0,0,0,0,0,0,0,0;8h0,500,0,0,0,0,0,0,0,0,0;8mu,55u,0,0,0,0,0,0,0,0,0;8so,5bo,0,0,0,0,0,0,0,0,0;8y8,5h8,0,0,0,0,0,0,0,0,0;942,5n2,0,0,0,0,0,0,0,0,0;99w,5sw,0,0,0,0,0,0,0,0,0;9fg,5yg,0,0,0,0,0,0,0,0,0;9la,64a,0,0,0,0,0,0,0,0,0;9r4,6a4,0,0,0,0,0,0,0,0,0;9wo,6fo,0,0,0,0,0,0,0,0,0;a2i,6li,0,0,0,0,0,0,0,0,0;a8c,6rc,0,0,0,0,0,0,0,0,0;adw,6ww,sw,0,0,0,0,0,0,0,0;ajq,72q,yg,0,0,0,0,0,0,0,0;apk,78k,140,0,0,0,0,0,0,0,0;av4,7e4,19k,0,0,0,0,0,0,0,0;b0y,7jy,1eu,0,0,0,0,0,0,0,0;b6s,7ps,1ke,0,0,0,0,0,0,0,0;bcc,7vc,1py,0,0,0,0,0,0,0,0;bi6,816,1vi,0,0,0,0,0,0,0,0;bnq,86q,212,0,0,0,0,0,0,0,0;btk,8ck,26m,0,0,0,0,0,0,0,0;bze,8ie,2bw,0,0,0,0,0,0,0,0;c4y,8ny,2hg,0,0,0,0,0,0,0,0;cas,8ts,2n0,0,0,0,0,0,0,0,0;cgm,8zm,2sk,0,0,0,0,0,0,0,0;cm6,956,2y4,0,0,0,0,0,0,0,0;cs0,9b0,33o,0,0,0,0,0,0,0,0;cxu,9gu,398,0,0,0,0,0,0,0,0;d3e,9me,3ei,sw,0,0,0,0,0,0,0;d98,9s8,3k2,yg,0,0,0,0,0,0,0;df2,9y2,3pm,140,0,0,0,0,0,0,0;dkm,a3m,3v6,19a,0,0,0,0,0,0,0;dqg,a9g,40q,1eu,0,0,0,0,0,0,0;dwa,afa,46a,1ke,0,0,0,0,0,0,0;e1u,aku,4bk,1py,0,0,0,0,0,0,0;e7o,aqo,4h4,1vi,0,0,0,0,0,0,0;edi,awi,4mo,212,0,0,0,0,0,0,0;ekg,b22,4s8,26c,0,0,0,0,0,0,0;etc,b7w,4xs,2bw,0,0,0,0,0,0,0;f28,bdq,53c,2hg,0,0,0,0,0,0,0;fbe,bja,58w,2n0,0,0,0,0,0,0,0;fka,bp4,5e6,2sk,0,0,0,0,0,0,0;ft6,buy,5jq,2y4,0,0,0,0,0,0,0;g22,c0i,5pa,33o,0,0,0,0,0,0,0;gay,c6c,5uu,38y,0,0,0,0,0,0,0;gju,cc6,60e,3ei,sw,0,0,0,0,0,0;gsq,chq,65y,3k2,yg,0,0,0,0,0,0;h1m,cnk,6b8,3pm,13q,0,0,0,0,0,0;has,ct4,6gs,3v6,19a,0,0,0,0,0,0;hjo,cyy,6mc,40q,1eu,0,0,0,0,0,0;hsk,d4s,6rw,460,1ke,0,0,0,0,0,0;i1g,dac,6xg,4bk,1py,0,0,0,0,0,0;iac,dg6,730,4h4,1vi,0,0,0,0,0,0;ij8,dm0,78k,4mo,212,0,0,0,0,0,0;is4,drk,7du,4s8,26c,0,0,0,0,0,0;j10,dxe,7je,4xs,2bw,0,0,0,0,0,0;ja6,e38,7oy,53c,2hg,0,0,0,0,0,0;jj2,e8s,7ui,58m,2n0,0,0,0,0,0,0;jry,eem,802,5e6,2sk,0,0,0,0,0,0;k0u,eme,85m,5jq,2y4,0,0,0,0,0,0;k9q,eva,8aw,5pa,33e,0,0,0,0,0,0;kim,f46,8gg,5uu,38y,0,0,0,0,0,0;kri,fd2,8m0,60e,3ei,sw,0,0,0,0,0;l0o,fm8,8rk,65o,3k2,y6,0,0,0,0,0;l9k,fv4,8x4,6b8,3pm,13q,0,0,0,0,0;lig,g40,92o,6gs,3v6,19a,0,0,0,0,0;lrc,gcw,988,6mc,40q,1eu,0,0,0,0,0;m08,gls,9di,6rw,460,1ke,0,0,0,0,0;m94,guo,9j2,6xg,4bk,1py,0,0,0,0,0;mi0,h3k,9om,730,4h4,1vi,0,0,0,0,0;mqw,hcg,9u6,78a,4mo,20s,0,0,0,0,0;n02,hlm,9zq,7du,4s8,26c,0,0,0,0,0;n8y,hui,a5a,7je,4xs,2bw,0,0,0,0,0;nhu,i3e,aak,7oy,532,2hg,0,0,0,0,0;nqq,ica,ag4,7ui,58m,2n0,0,0,0,0,0;nzm,il6,alo,802,5e6,2sk,0,0,0,0,0;o8i,iu2,ar8,85c,5jq,2xu,0,0,0,0,0;ohe,j2y,aws,8aw,5pa,33e,0,0,0,0,0;oqa,jbu,b2c,8gg,5uu,38y,0,0,0,0,0;ozg,jl0,b7m,8m0,604,3ei,sm,0,0,0,0;p8c,jtw,bd6,8rk,65o,3k2,y6,0,0,0,0;ph8,k2s,biq,8x4,6b8,3pm,13q,0,0,0,0;pq4,kbo,boa,92o,6gs,3v6,19a,0,0,0,0;pz0,kkk,btu,97y,6mc,40g,1eu,0,0,0,0;q7w,ktg,bze,9di,6rw,460,1ke,0,0,0,0;qgs,l2c,c4y,9j2,6xg,4bk,1py,0,0,0,0;qpy,lbi,ca8,9om,72q,4h4,1v8,0,0,0,0;qyu,lke,cfs,9u6,78a,4mo,20s,0,0,0,0;r7q,lta,clc,9zq,7du,4s8,26c,0,0,0,0;rgw,m2g,cr6,a5a,7jo,4xs,2c6,0,0,0,0;rqc,mbw,cx0,ab4,7pi,53m,2i0,0,0,0,0;rzs,mlc,d2u,ah8,7vc,59q,2nu,0,0,0,0;s9i,mv2,d8o,an2,816,5fk,2to,0,0,0,0;siy,n4i,dei,asw,870,5le,2zi,0,0,0,0;sse,ndy,dkm,ayq,8d4,5r8,35m,0,0,0,0;t1u,nne,dqg,b4k,8iy,5x2,3bg,0,0,0,0;tbk,nx4,dwa,bae,8os,62w,3ha,ve,0,0,0;tl0,o6k,e24,bgi,8um,690,3n4,11i,0,0,0;tym,og0,e7y,bmc,90g,6eu,3sy,17c,0,0,0;umi,opg,ee2,bs6,96k,6ko,3z2,1d6,0,0,0;va4,oyw,elk,by0,9ce,6qi,44w,1j0,0,0,0;vy0,p8m,euq,c3u,9i8,6wc,4aq,1ou,0,0,0;wlw,pi2,f3w,c9y,9o2,72g,4gk,1uy,0,0,0;x9i,pri,fd2,cfs,9tw,78a,4me,20s,0,0,0;xxe,q0y,fm8,clm,a00,7e4,4si,26m,0,0,0;yl0,qao,fve,crg,a5u,7jy,4yc,2cg,0,0,0;z8w,qk4,g4k,cxa,abo,7ps,546,2ia,0,0,0;zws,qtk,gdq,d3e,ahi,7vw,5a0,2oe,0,0,0;10ke,r30,gmw,d98,anc,81q,5fu,2u8,0,0,0;118a,rcq,gw2,df2,atg,87k,5ly,302,0,0,0;11vw,rm6,h58,dkw,aza,8de,5rs,35w,0,0,0;12js,rvm,hee,dqq,b54,8j8,5xm,3bq,0,0,0;137e,s52,hnk,dwu,bay,8pc,63g,3hu,vy,0,0;13va,sei,hwq,e2o,bgs,8v6,69a,3no,11s,0,0;14j6,so8,i5w,e8i,bmm,910,6f4,3ti,17m,0,0;156s,sxo,if2,eec,bsq,96u,6l8,3zc,1dq,0,0;15uo,t74,io8,eme,byk,9co,6r2,456,1jk,0,0;16ia,tgk,ix4,eva,c4e,9is,6ww,4ba,1pe,0,0;1766,tqa,j6a,f4g,ca8,9om,72q,4h4,1v8,0,0;17ts,ubo,jfg,fdm,cg2,9ug,78k,4my,212,0,0;18ho,uzk,jom,fms,cm6,a0a,7eo,4ss,276,0,0;195k,vng,jxs,fvy,cs0,a64,7ki,4ym,2d0,0,0;19t6,wb2,k6y,g54,cxu,ac8,7qc,54q,2iu,0,0;1ah2,wyy,kg4,gea,d3o,ai2,7w6,5ak,2oo,0,0;1b4o,xmk,kpa,gng,d9i,anw,820,5ge,2ui,0,0;1bsk,yag,kyg,gwm,dfm,atq,884,5m8,30m,0,0;1cg6,yy2,l7m,h5s,dlg,azk,8dy,5s2,36g,0,0;1d42,zly,lgs,hey,dra,b5o,8js,5y6,3ca,0,0;1dry,109u,lpy,ho4,dx4,bbi,8pm,640,3i4,wi,0;1efk,10xg,lz4,hxa,e2y,bhc,8vg,69u,3ny,12c,0;1f3g,11lc,m8a,i6g,e92,bn6,91k,6fo,3u2,186,0;1fr2,128y,mhg,ifm,eew,bt0,97e,6li,3zw,1e0,0;1gey,12wu,mqm,ios,emy,byu,9d8,6rc,45q,1ju,0;1h2k,13kg,mzs,ixy,ew4,c4y,9j2,6xg,4bk,1py,0;1hqg,148c,n8y,j74,f5a,cas,9ow,73a,4he,1vs,0;1iec,14w8,ni4,jga,feg,cgm,9v0,794,4ni,21m,0;1j1y,15ju,nra,jpg,fnm,cmg,a0u,7ey,4tc,27g,0;1jpu,167q,o0g,jym,fws,csa,a6o,7ks,4z6,2da,0;1kdg,16vc,o9m,k7s,g5y,cye,aci,7qw,550,2je,0;1lda,17v6,on8,kle,gjk,d70,ale,7zi,5dw,2s0,0;1mos,196o,p5k,l3q,h1w,diy,ax2,8bg,5pk,33y,0;1o0a,1ai6,pnw,lm2,hk8,dum,b90,8n4,61i,3fm,u0;1pbs,1bto,q68,m4e,i2k,e6k,bko,8z2,6d6,3rk,15o;1qna,1d56,qok,mmq,ikw,ej2,bwm,9aq,6p4,438,1hm;1rys,1ego,r6w,n52,j38,f1e,c8a,9me,70s,4ew,1ta;1tak,1fsg,rp8,nne,jlk,fjq,cjy,9yc,7cg,4qu,24y;1um2,1h3y,s7k,o5q,k3w,g22,cvw,aa0,7oe,52i,2gw;1vxk,1ifg,spw,oo2,km8,gke,d7k,aly,802,5eg,2sk;1x92,1jqy,t88,p6e,l4k,h2q,dj8,axm,8bq,5q4,348;1ykk,1l2g,tqk,poq,lmw,hl2,dv6,b9a,8no,61s,3g6;1zw2,1mdy,uyg,q72,m58,i3e,e6u,bl8,8zc,6dq,3ru;21mu,1npg,w8a,qpe,mnk,ilq,ejw,bww,9ba,6pe,43s;23iw,1p18,xi4,r7q,n5w,j42,f28,c8u,9my,71c,4fg;25eo,1qcq,yry,rps,nny,jm4,fka,cki,9ym,7d0,4r4;27aq,1ro8,101s,s84,o6a,k4g,g2m,cw6,aak,7oo,532;296i,1szq,11bm,sqg,oom,kms,gky,d84,am8,80m,5eq;2b2k,1ub8,12j8,t7y,p64,l4a,h2g,dj8,axm,8bq,5q4;2cyc,1vmq,13qu,tpg,pnm,lls,hjy,dum,b8q,8n4,618;2eue,1wyi,14y6,utq,q54,m3a,i1g,e5q,bju,8y8,6cc;2gq6,1ya0,165s,w12,qmc,mki,iio,egu,buy,99c,6ng;2im8,1zli,17d4,x8o,r3u,n20,j06,eyc,c6c,9kg,6yu;2ki0,217k,18kq,yg0,rl2,nj8,jhe,ffk,chg,9vk,79y;2me2,233m,19s2,znm,s2k,o0q,jyw,fx2,csk,a6y,7l2;2o9u,24ze,1azo,10uy,sk2,oi8,kge,gek,d3o,ai2,7w6;2q5w,26vg,1c70,122k,t1a,ozg,kxm,gvs,df2,at6,87k;2s1o,28r8,1dem,139w,tis,pgy,lf4,hda,dq6,b4a,8io;2txq,2ana,1ely,14h8,ucs,py6,lwc,hui,e1a,bfo,8ts;2vti,2cj2,1fta,15ou,vk4,qfo,mdu,ic0,ece,bqs,94w;2xpk,2ef4,1h0w,16w6,wrq,qww,mv2,it8,ere,c1w,9ga;2zlc,2gaw,1i88,183s,xz2,ree,nck,jaq,f8w,cd0,9re;31he,2i6y,1jfu,19b4,z6o,rvw,nu2,js8,fqe,co4,a2i;33d6,2k2q,1kn6,1aiq,10e0,sd4,oba,k9g,g7m,czi,adm;3598,2lys,1lus,1bq2,11lm,sum,oss,kqy,gp4,dam,aoq;3750,2nuk,1n24,1cxo,12sy,tbu,pa0,l86,h6c,dlq,b04;3912,2pqm,1o9q,1e50,140k,tvu,pri,lpo,hnu,dwu,bb8;3awu,2rme,1ph2,1fcm,157w,v3g,q90,m76,i5c,e88,bmc;3csw,2tig,1qoe,1gjy,16f8,was,qq8,moe,imk,ekq,bxg;3ihc,2x0a,1t0k,1ivu,18re,ymo,rnu,nm0,jk6,fic,cj4;3kji,2z1w,1uc2,1k7m,1a2w,zyg,s70,o56,k3c,g1i,cvc;3mlo,313s,1vnk,1lj4,1bee,119y,spw,oo2,km8,gke,d7k;3onu,335e,1wz2,1mum,1cpw,12lg,t8s,p6y,l54,h3a,djs;3qq0,357a,1yak,1o64,1e1e,13wy,ts8,pq4,loa,hmg,dw0;3ss6,378w,1zmc,1phm,1fd6,158g,v40,q90,m76,i5c,e88;3uuc,39as,218o,1qt4,1goo,16jy,wfi,qs6,mqc,ioi,emo;3wwi,3bce,234q,1s4m,1i06,17vg,xr0,rb2,n98,j7e,f5k;3yyo,3dea,250i,1tge,1jbo,1978,z2i,ru8,nse,jqk,foq;410u,3ffw,26wk,1urw,1kn6,1aiq,10e0,sd4,oba,k9g,g7m;4330,3hhs,28sc,1w3e,1lyo,1bu8,11pi,swa,oug,ksm,gqs;4556,3jje,2aoe,1xew,1nag,1d5q,131a,tf6,pdc,lbi,h9o;477c,3lla,2ck6,1yqe,1oly,1eh8,14cs,u82,pwi,luo,hsu;499i,3nmw,2eg8,201w,1pxg,1fsq,15oa,vjk,qfe,mdk,ibq;4bbo,3pos,2gc0,21v6,1r8y,1h48,16zs,wv2,qya,mwg,ium;4ddu,3rqe,2i82,23r8,1skg,1ig0,18ba,y6u,rhg,nfm,jds;4fg0,3tsa,2k3u,25n0,1tvy,1jri,19ms,zic,s0c,nyi,jwo;4hi6,3vtw,2lzw,27j2,1v7g,1l30,1aya,10tu,sji,oho,kfu;4jkc,3xvs,2nvo,29eu,1wj8,1mei,1ca2,125c,t2e,p0k,kyq;4lmi,3zxe,2prq,2baw,1xuq,1nq0,1dlk,13gu,tlk,pjq,lhw;4noo,41za,2rni,2d6o,1z68,1p1i,1ex2,14sc,unw,q2m,m0s;4pqu,440w,2tjk,2f2q,20lw,1qda,1g8k,1644,vze,qls,mjy;4rt0,462s,2vfc,2gyi,22ho,1ros,1hk2,17fm,xaw,r4o,n2u;4tv6,484e,2xbe,2iuk,24dq,1t0a,1ivk,18r4,yme,rnu,nm0;4vxc,4a6a,2z76,2kqc,269i,1ubs,1k72,1a2m,zxw,s6q,o4w;4xzi,4c7w,3138,2mme,285k,1vna,1liu,1be4,119o,spw,oo2;501o,4e9s,32z0,2oi6,2a1c,1wys,1muc,1cpm,12l6,t8s,p6y;523u,4gbe,34v2,2qe8,2bxe,1yaa,1o5u,1e14,13wo,try,ppu;5460,4ida,36qu,2sa0,2dt6,1zm2,1phc,1fcw,1586,v3q,q90;5686,4kew,38mw,2u62,2fp8,218e,1qsu,1goe,16jo,wf8,qrw;58ac,4mgs,3aio,2w1u,2hl0,2346,1s4c,1hzw,17v6,xqq,rb2;5aci,4oie,3ceq,2xxw,2jh2,2508,1tg4,1jbe,196y,z28,rty;5ceo,4qka,3eai,2zto,2lcu,26w0,1urm,1kmw,1aig,10dq,sd4;5egu,4slw,3g6k,31pq,2n8w,28s2,1w34,1lye,1bty,11p8,sw0;5gj0,4uns,3i2c,33li,2p4o,2anu,1xem,1n9w,1d5g,130q,tf6;5il6,4wpe,3jye,35hk,2r0q,2cjw,1yq4,1olo,1egy,14ci,u7s;5knc,4yra,3lu6,37dc,2swi,2efo,201m,1px6,1fsg,15o0,vja;5mt4,50ws,3ntu,39d0,2uw6,2gfc,21yi,1rb6,1h6q,1720,wxk;5oz6,532a,3pti,3bco,2wvu,2if0,23y6,1spg,1ikq,18ga,ybk;5r4y,557s,3rt6,3dcc,2yvi,2keo,25xu,1u3q,1jz0,19uk,zpu;5tb0,57da,3tsu,3fc0,30v6,2mec,27xi,1vhq,1lda,1b8k,1144;5xe8,5bg8,3xpy,3j94,34sa,2qbg,2bum,1xds,1mra,1cmu,12i4;5zka,5dlq,3zpm,3l8s,36ry,2sb4,2dua,1zdg,1o5k,1e0u,13we;61q2,5fr8,41pa,3n8g,38rm,2uas,2fty,21d4,1pjk,1ff4,15ae;63w4,5hwq,43oy,3p84,3ara,2wag,2htm,23cs,1qxu,1gte,16oo;661w,5k28,45om,3r7s,3cqy,2ya4,2jta,25cg,1sc4,1i7e,182y;687y,5m7q,47oa,3t7g,3eqm,309s,2lsy,27c4,1tq4,1jlo,19gy;6adq,5od8,49ny,3v74,3gqa,329g,2nsm,29bs,1v4e,1kzo,1av8;6cjs,5qiq,4bnm,3x6s,3ipy,3494,2psa,2bbg,1wum,1mdy,1c98;6epk,5so8,4dna,3z6g,3kpm,368s,2rry,2db4,1yua,1ns8,1dni;6gvm,5utq,4fmy,4164,3mpa,388g,2trm,2fas,20ty,1p68,1f1s;6j1e,5wz8,4hmm,435s,3ooy,3a84,2vra,2hag,22tm,1qki,1gfs;6l7g,5z4q,4jma,455g,3qom,3c7s,2xqy,2ja4,24ta,1ryi,1hu2;6nd8,61a8,4lly,4754,3soa,3e7g,2zqm,2l9s,26sy,1tcs,1j82;6pja,63fq,4nlm,494s,3uny,3g74,31qa,2n9g,28sm,1ur2,1kmc;6rp2,65l8,4pla,4b4g,3wnm,3i6s,33py,2p94,2asa,1wbg,1m0m;6tv4,67qq,4rky,4d44,3yna,3k6g,35pm,2r8s,2cry,1yb4,1nem;6w0w,69w8,4tkm,4f3s,40my,3m64,37pa,2t8g,2erm,20as,1osw;6y6y,6c1q,4vka,4h3g,42mm,3o5s,39oy,2v84,2gra,22ag,1q6w;70cq,6e78,4xjy,4j34,44ma,3q5g,3bom,2x7s,2iqy,24a4,1rl6;72is,6gcq,4zjm,4l2s,46ly,3s54,3doa,2z7g,2kqm,269s,1szg;74ok,6ii8,51ja,4n2g,48lm,3u4s,3fny,3174,2mqa,289g,1udg;76um,6knq,53iy,4p24,4ala,3w4g,3hnm,336s,2opy,2a94,1vsa;790e,6mt8,55im,4r1s,4cky,3y44,3jna,356g,2qpm,2c8s,1xry;7b6g,6oyq,57ia,4t1g,4ekm,403s,3lmy,3764,2spa,2e8g,1zrm;7dc8,6r48,59hy,4v14,4gka,423g,3nmm,395s,2uoy,2g84,21ra;7fia,6t9q,5bhm,4x0s,4ijy,4434,3pma,3b5g,2wom,2i7s,23qy;7ho2,6vf8,5dha,4z0g,4kjm,462s,3rly,3d54,2yoa,2k7g,25qm;7ju4,6xkq,5fgy,5104,4mja,482g,3tlm,3f4s,30ny,2m74,27qa;7lzw,6zq8,5hgm,52zs,4oiy,4a24,3vla,3h4g,32nm,2o6s,29py;7o5y,71vq,5jga,54zg,4qim,4c1s,3xky,3j44,34na,2q6g,2bpm;7qbq,7418,5lfy,56z4,4sia,4e1g,3zkm,3l3s,36my,2s64,2dpa;7shs,766q,5nfm,58ys,4uhy,4g14,41ka,3n3g,38mm,2u5s,2foy;7unk,78c8,5pfa,5ayg,4whm,4i0s,43jy,3p34,3ama,2w5g,2hom;7wtm,7ahq,5rey,5cy4,4yha,4k0g,45jm,3r2s,3cly,2y54,2joa;7yze,7cn8,5tem,5exs,50gy,4m04,47ja,3t2g,3elm,304s,2lny;815g,7esq,5vea,5gxg,52gm,4nzs,49iy,3v24,3gla,324g,2nnm;83b8,7gy8,5xdy,5ix4,54ga,4pzg,4bim,3x1s,3iky,3444,2pna;85ha,7j3q,5zdm,5kws,56fy,4rz4,4dia,3z1g,3kkm,363s,2rmy;87n2,7l98,61da,5mwg,58fm,4tys,4fhy,4114,3mka,383g,2tmm;89t4,7neq,63cy,5ow4,5afa,4vyg,4hhm,430s,3ojy,3a34,2vma;8byw,7pk8,65cm,5qvs,5cey,4xy4,4jha,450g,3qjm,3c2s,2xly;8e4y,7rpq,67ca,5svg,5eem,4zxs,4lgy,4704,3sja,3e2g,2zlm;8gaq,7tv8,69by,5uv4,5gea,51xg,4ngm,48zs,3uiy,3g24,31la;8igs,7w0q,6bbm,5wus,5idy,53x4,4pga,4azg,3wim,3i1s,33ky;8kmk,7y68,6dba,5yug,5kdm,55ws,4rfy,4cz4,3yia,3k1g,35km;8msm,80bq,6fay,60u4,5mda,57wg,4tfm,4eys,40hy,3m14,37ka;8oye,82h8,6ham,62ts,5ocy,59w4,4vfa,4gyg,42hm,3o0s,39jy;8r4g,84mq,6jaa,64tg,5qcm,5bvs,4xey,4iy4,44ha,3q0g,3bjm;8ta8,86s8,6l9y,66t4,5sca,5dvg,4zem,4kxs,46gy,3s04,3dja;8vga,88xq,6n9m,68ss,5uby,5fv4,51ea,4mxg,48gm,3tzs,3fiy;8xm2,8b38,6p9a,6asg,5wbm,5hus,53dy,4ox4,4aga,3vzg,3him;8zs4,8d8q,6r8y,6cs4,5yba,5jug,55dm,4qws,4cfy,3xz4,3jia;91xw,8fe8,6t8m,6ers,60ay,5lu4,57da,4swg,4efm,3zys,3lhy;943y,8hjq,6v8a,6grg,62am,5nts,59cy,4uw4,4gfa,41yg,3nhm;969q,8jp8,6x7y,6ir4,64aa,5ptg,5bcm,4wvs,4iey,43y4,3pha;98fs,8luq,6z7m,6kqs,669y,5rt4,5dca,4yvg,4kem,45xs,3rgy;9alk,8o08,717a,6mqg,689m,5tss,5fby,50v4,4mea,47xg,3tgm;9crm,8q5q,736y,6oq4,6a9a,5vsg,5hbm,52us,4ody,49x4,3vga;9exe,8sb8,756m,6qps,6c8y,5xs4,5jba,54ug,4qdm,4bws,3xfy;9h3g,8ugq,776a,6spg,6e8m,5zrs,5lay,56u4,4sda,4dwg,3zfm;9j98,8wm8,795y,6up4,6g8a,61rg,5nam,58ts,4ucy,4fw4,41fa;9lfa,8yrq,7b5m,6wos,6i7y,63r4,5paa,5atg,4wcm,4hvs,43ey;9nl2,90x8,7d5a,6yog,6k7m,65qs,5r9y,5ct4,4yca,4jvg,45em;a2y4,9ga0,7z44,7kna,766g,6rpm,6d8s,5yry,5kb4,55ua,4rdg;a72g,9kds,832w,7om2,7a58,6voe,6h7k,62qq,5o9w,59t2,4vc8;a9cy,9mk4,8548,7qne,7c6k,6xpq,6j8w,64s2,5qb8,5bue,4xdk;acus,9oqg,875k,7soq,7e7w,6zr2,6la8,66te,5sck,5dvq,4zew;agcw,9qws,896w,7uq2,7g98,71se,6nbk,68uq,5udw,5fx2,51g8;ajv0,9t34,8b88,7wre,7iak,73tq,6pcw,6aw2,5wf8,5hye,53hk;ancu,9v9g,8d9k,7ysq,7kbw,75v2,6re8,6cxe,5ygk,5jzq,55iw;aquy,9xfs,8faw,80u2,7md8,77we,6tfk,6eyq,60hw,5m12,57k8;aucs,9zm4,8hc8,82ve,7oek,79xq,6vgw,6h02,62j8,5o2e,59lk;axuw,a1sg,8jdk,84wq,7qfw,7bz2,6xi8,6j1e,64kk,5q3q,5bmw;b1d0,a3ys,8lew,86y2,7sh8,7e0e,6zjk,6l2q,66lw,5s52,5do8;b4uu,a654,8ng8,88ze,7uik,7g1q,71kw,6n42,68n8,5u6e,5fpk;b8cy,a8bg,8phk,8b0q,7wjw,7i32,73m8,6p5e,6aok,5w7q,5hqw;bbus,abc2,8riw,8d22,7yl8,7k4e,75nk,6r6q,6cpw,5y92,5js8;bfcw,aetc,8tk8,8f3e,80mk,7m5q,77ow,6t82,6er8,60ae,5ltk;biv0,aiaw,8vlk,8h4q,82nw,7o72,79q8,6v9e,6gsk,62bq,5nuw;bmcu,als6,8xmw,8j62,84p8,7q8e,7brk,6xaq,6itw,64d2,5pw8;bpuy,ap9g,8zo8,8l7e,86qk,7s9q,7dsw,6zc2,6kv8,66ee,5rxk;btcs,asqq,91pk,8n8q,88rw,7ub2,7fu8,71de,6mwk,68fq,5tyw;bwuw,aw80,93qw,8pa2,8at8,7wce,7hvk,73eq,6oxw,6ah2,5w08;c0d0,azpk,95s8,8rbe,8cuk,7ydq,7jww,75g2,6qz8,6cie,5y1k;c3uu,b36u,97tk,8tcq,8evw,80f2,7ly8,77he,6t0k,6ejq,602w;c7cy,b6o4,99uw,8ve2,8gx8,82ge,7nzk,79iq,6v1w,6gl2,6248;caus,ba5e,9bw8,8xfe,8iyk,84hq,7q0w,7bk2,6x38,6ime,645k;cecw,bdmo,9dxk,8zgq,8kzw,86j2,7s28,7dle,6z4k,6knq,666w;chv0,bh48,9fyw,91i2,8n18,88ke,7u3k,7fmq,715w,6mp2,6888;clcu,bkli,9i08,93je,8p2k,8alq,7w4w,7ho2,7378,6oqe,6a9k;couy,bo2s,9k1k,95kq,8r3w,8cn2,7y68,7jpe,758k,6qrq,6caw;cscs,brk2,9m2w,97m2,8t58,8eoe,807k,7lqq,779w,6st2,6ec8;cvuw,bv1c,9o48,99ne,8v6k,8gpq,828w,7ns2,79b8,6uue,6gdk;czd0,byiw,9q5k,9boq,8x7w,8ir2,84a8,7pte,7bck,6wvq,6iew;d2uu,c206,9s6w,9dq2,8z98,8kse,86bk,7ruq,7ddw,6yx2,6kg8;d6cy,c5hg,9u88,9fre,91ak,8mtq,88cw,7tw2,7ff8,70ye,6mhk;d9us,c8yq,9w9k,9hsq,93bw,8ov2,8ae8,7vxe,7hgk,72zq,6oiw;ddcw,ccg0,9yaw,9ju2,95d8,8qwe,8cfk,7xyq,7jhw,7512,6qk8;dgv0,cfxk,a0c8,9lve,97ek,8sxq,8egw,8002,7lj8,772e,6slk;dkcu,cjeu,a2dk,9nwq,99fw,8uz2,8gi8,821e,7nkk,793q,6umw;dnuy,cmw4,a4ew,9py2,9bh8,8x0e,8ijk,842q,7plw,7b52,6wo8;drcs,cqde,a6g8,9rze,9dik,8z1q,8kkw,8642,7rn8,7d6e,6ypk;duuw,ctuo,a8hk,9u0q,9fjw,9132,8mm8,885e,7tok,7f7q,70qw;dyd0,cxc8,abe0,9w22,9hl8,934e,8onk,8a6q,7vpw,7h92,72s8;e1uu,d0ti,aen8,9y3e,9jmk,955q,8qow,8c82,7xr8,7jae,74tk;e5cy,d4as,ahwg,a04q,9lnw,9772,8sq8,8e9e,7zsk,7lbq,76uw;e8us,d7s2,al5y,a262,9np8,998e,8urk,8gaq,81tw,7nd2,78w8;eccw,db9c,aof6,a47e,9pqk,9b9q,8wsw,8ic2,83v8,7pee,7axk;efv0,deqw,aroo,a68q,9rrw,9db2,8yu8,8kde,85wk,7rfq,7cyw;ejcu,di86,auxw,a8a2,9tt8,9fce,90vk,8meq,87xw,7th2,7f08;emuy,dlpg,ay74,ab1s,9vuk,9hdq,92ww,8og2,89z8,7vie,7h1k;eqcs,dp6q,b1gm,aeba,9xvw,9jf2,94y8,8qhe,8c0k,7xjq,7j2w;etuw,dso0,b4pu,ahki,9zx8,9lge,96zk,8siq,8e1w,7zl2,7l48;exd0,dw5k,b7zc,aku0,a1yk,9nhq,990w,8uk2,8g38,81me,7n5k;f0uu,dzmu,bb8k,ao38,a3zw,9pj2,9b28,8wle,8i4k,83nq,7p6w;f4cy,e344,behs,arcg,a618,9rke,9d3k,8ymq,8k5w,85p2,7r88;f7us,e6le,bhra,auly,a82k,9tlq,9f4w,90o2,8m78,87qe,7t9k;fbcw,ea2o,bl0i,axv6,aapu,9vn2,9h68,92pe,8o8k,89rq,7vaw;fev0,edk8,boa0,b14o,adzc,9xoe,9j7k,94qq,8q9w,8bt2,7xc8;ficu,eh1i,brj8,b4dw,ah8k,9zpq,9l8w,96s2,8sb8,8due,7zdk;fluy,ekis,busg,b7n4,akhs,a1r2,9na8,98te,8uck,8fvq,81ew;fpcs,eo02,by1y,bawm,anra,a3se,9pbk,9auq,8wdw,8hx2,83g8;fsuw,erhc,c1b6,be5u,ar0i,a5tq,9rcw,9cw2,8yf8,8jye,85hk;fwd0,euyw,c4ko,bhfc,aua0,a7v2,9te8,9exe,90gk,8lzq,87iw;fzuu,eyg6,c7tw,bkok,axj8,aadw,9vfk,9gyq,92hw,8o12,89k8;g3cy,f1xg,cb34,bnxs,b0sg,adn4,9xgw,9j02,94j8,8q2e,8blk;g6us,f5eq,cecm,br7a,b41y,agwm,9zi8,9l1e,96kk,8s3q,8dmw;gacw,f8w0,chlu,bugi,b7b6,ak5u,a1jk,9n2q,98lw,8u52,8fo8;gdv0,fcdk,ckvc,bxq0,bako,anfc,a3kw,9p42,9an8,8w6e,8hpk;ghcu,ffuu,co4k,c0z8,bdtw,aqok,a5m8,9r5e,9cok,8y7q,8jqw;gkuy,fjc4,crds,c48g,bh34,atxs,a7nk,9t6q,9epw,9092,8ls8;gocs,fmte,cuna,c7hy,bkcm,ax7a,aa1y,9v82,9gr8,92ae,8ntk;gruw,fqao,cxwi,car6,bnlu,b0gi,adb6,9x9e,9isk,94bq,8puw;gvd0,fts8,d160,ce0o,bqvc,b3q0,agko,9zaq,9ktw,96d2,8rw8;gyuu,fx9i,d4f8,ch9w,bu4k,b6z8,ajtw,a1c2,9mv8,98ee,8txk;h2cy,g0qs,d7og,ckj4,bxds,ba8g,an34,a3de,9owk,9afq,8vyw;h5us,g482,daxy,cnsm,c0na,bdhy,aqcm,a5eq,9qxw,9ch2,8y08;h9cw,g7pc,de76,cr1u,c3wi,bgr6,atlu,a7g2,9sz8,9eie,901k;hcv0,gb6w,dhgo,cubc,c760,bk0o,awvc,a9q0,9v0k,9gjq,922w;hgcu,geo6,dkpw,cxkk,caf8,bn9w,b04k,acz8,9x1w,9il2,9448;hjuy,gi5g,dnz4,d0ts,cdog,bqj4,b3ds,ag8g,9z38,9kme,965k;hncs,glmq,dr8m,d43a,cgxy,btsm,b6na,ajhy,a14k,9mnq,986w;hquw,gp40,duhu,d7ci,ck76,bx1u,b9wi,amr6,a35w,9op2,9a88;hud0,gslk,dxrc,dam0,cngo,c0bc,bd60,aq0o,a578,9qqe,9c9k;hxuu,gw2u,e10k,ddv8,cqpw,c3kk,bgf8,at9w,a78k,9srq,9eaw;i1cy,gzk4,e49s,dh4g,ctz4,c6ts,bjog,awj4,a9ds,9ut2,9gc8;i4us,h31e,e7ja,dkdy,cx8m,ca3a,bmxy,azsm,acna,9wue,9idk;i8cw,h6io,easi,dnn6,d0hu,cdci,bq76,b31u,afwi,9yvq,9kew;ibv0,ha08,ee20,dqwo,d3rc,cgm0,btgo,b6bc,aj60,a0x2,9mg8;ifcu,hdhi,ehb8,du5w,d70k,cjv8,bwpw,b9kk,amf8,a2ye,9ohk;iiuy,hgys,ekkg,dxf4,da9s,cn4g,bzz4,bcts,apog,a4zq,9qiw;imcs,hkg2,enty,e0om,ddja,cqdy,c38m,bg3a,asxy,a712,9sk8;ipuw,hnxc,er36,e3xu,dgsi,ctn6,c6hu,bjci,aw76,a92e,9ulk;itd0,hrew,euco,e77c,dk20,cwwo,c9rc,bmm0,azgo,acbc,9wmw;iwuu,huw6,exlw,eagk,dnb8,d05w,cd0k,bpv8,b2pw,afkk,9yo8;j0cy,hydg,f0v4,edps,dqkg,d3f4,cg9s,bt4g,b5z4,aits,a0pk;j3us,i1uq,f44m,egza,dtty,d6om,cjja,bwdy,b98m,am3a,a2qw;j7cw,i5c0,f7du,ek8i,dx36,d9xu,cmsi,bzn6,bchu,apci,a4s8;jav0,i8tk,fanc,eni0,e0co,dd7c,cq20,c2wo,bfrc,asm0,a6tk;jecu,icau,fdwk,eqr8,e3lw,dggk,ctb8,c65w,bj0k,avv8,a8uw;jhuy,ifs4,fh5s,eu0g,e6v4,djps,cwkg,c9f4,bm9s,az4g,abz4;jlcs,ij9e,fkfa,ex9y,ea4m,dmza,czty,ccom,bpja,b2dy,af8m;jouw,imqo,fnoi,f0j6,eddu,dq8i,d336,cfxu,bssi,b5n6,aihu;jsd0,iq88,fqy0,f3so,egnc,dti0,d6co,cj7c,bw20,b8wo,alrc;jvuu,itpi,fu78,f71w,ejwk,dwr8,d9lw,cmgk,bzb8,bc5w,ap0k;jzcy,ix6s,fxgg,fab4,en5s,e00g,dcv4,cpps,c2kg,bff4,as9s;k2us,j0o2,g0py,fdkm,eqfa,e39y,dg4m,csza,c5ty,biom,avja;k6cw,j45c,g3z6,fgtu,etoi,e6j6,djdu,cw8i,c936,blxu,aysi;k9v0,j7mw,g78o,fk3c,ewy0,e9so,dmnc,czi0,ccco,bp7c,b220;kdcu,jb46,gahw,fnck,f078,ed1w,dpwk,d2r8,cflw,bsgk,b5b8;kguy,jelg,gdr4,fqls,f3gg,egb4,dt5s,d60g,civ4,bvps,b8kg;kkcs,ji2q,gh0m,ftva,f6py,ejkm,dwfa,d99y,cm4m,byza,bbty;knuw,jlk0,gk9u,fx4i,f9z6,emtu,dzoi,dcj6,cpdu,c28i,bf36;krd0,jp1k,gnjc,g0e0,fd8o,eq3c,e2y0,dfso,csnc,c5i0,bico;kuuu,jsiu,gqsk,g3n8,fghw,etck,e678,dj1w,cvwk,c8r8,bllw;kycy,jw04,gu1s,g6wg,fjr4,ewls,e9gg,dmb4,cz5s,cc0g,bov4;l1us,jzhe,gxba,ga5y,fn0m,ezva,ecpy,dpkm,d2fa,cf9y,bs4m;l5cw,k2yo,h0ki,gdf6,fq9u,f34i,efz6,dstu,d5oi,cij6,bvdu;l8v0,k6g8,h3u0,ggoo,ftjc,f6e0,ej8o,dw3c,d8y0,clso,bync;lccu,k9xi,h738,gjxw,fwsk,f9n8,emhw,dzck,dc78,cp1w,c1wk;lfuy,kdes,hacg,gn74,g01s,fcwg,epr4,e2ls,dfgg,csb4,c55s;ljcs,kgw2,hdly,gqgm,g3ba,fg5y,et0m,e5va,dipy,cvkm,c8fa;lmuw,kkdc,hgv6,gtpu,g6ki,fjf6,ew9u,e94i,dlz6,cytu,cboi;lqd0,knuw,hk4o,gwzc,g9u0,fmoo,ezjc,ece0,dp8o,d23c,cey0;ltuu,krc6,hndw,h08k,gd38,fpxw,f2sk,efn8,dshw,d5ck,ci78;lxcy,kutg,hqn4,h3hs,ggcg,ft74,f61s,eiwg,dvr4,d8ls,clgg;m0us,kyaq,htwm,h6ra,gjly,fwgm,f9ba,em5y,dz0m,dbva,copy;m4cw,l1s0,hx5u,ha0i,gmv6,fzpu,fcki,epf6,e29u,df4i,crz6;m7yc,l5cw,i0io,hddc,gq80,g32o,ffxc,ess0,e5mo,dihc,cvc0;mbkc,l8y2,i3vs,hgqg,gtl4,g6fs,fjag,ew54,e8zs,dlug,cyp4;mf6c,lcji,i796,hk3u,gwyi,g9t6,fmnu,ezii,ecd6,dp7u,d22i;misc,lg4o,iamk,hnh8,h0bw,gd6k,fq18,f2vw,efqk,dsl8,d5fw;mmec,ljq4,idzy,hqum,h3pa,ggjy,ftem,f69a,ej3y,dvym,d8ta;mq0c,lnbk,ihdc,hu80,h72o,gjxc,fws0,f9mo,emhc,dzc0,dc6o;mtmc,lqwq,ikqg,hxl4,hafs,gnag,g054,fczs,epug,e2p4,dfjs;mx8c,lui6,io3u,i0yi,hdt6,gqnu,g3ii,fgd6,et7u,e62i,dix6;n0uc,ly3c,irh8,i4bw,hh6k,gu18,g6vw,fjqk,ewl8,e9fw,dmak;n4gc,m1os,iuum,i7pa,hkjy,gxem,ga9a,fn3y,ezym,ecta,dpny;n82c,m5a8,iy80,ib2o,hnxc,h0s0,gdmo,fqhc,f3c0,eg6o,dt1c;nboc,m8ve,j1l4,iefs,hrag,h454,ggzs,ftug,f6p4,ejjs,dweg;nfac,mcgu,j4yi,iht6,hunu,h7ii,gkd6,fx7u,fa2i,emx6,dzru;niwc,mg20,j8bw,il6k,hy18,havw,gnqk,g0l8,fdfw,eqak,e358;nmic,mjng,jbpa,iojy,i1em,he9a,gr3y,g3ym,fgta,etny,e6im;nq4c,mn8w,jf2o,irxc,i4s0,hhmo,guhc,g7c0,fk6o,ex1c,e9w0;ntqc,mqu2,jifs,ivag,i854,hkzs,gxug,gap4,fnjs,f0eg,ed94;nxcc,mufi,jlt6,iynu,ibii,hod6,h17u,ge2i,fqx6,f3ru,egmi;o0yc,my0o,jp6k,j218,ievw,hrqk,h4l8,ghfw,fuak,f758,ejzw;o4kc,n1m4,jsjy,j5em,ii9a,hv3y,h7ym,gkta,fxny,faim,enda;o86c,n57k,jvxc,j8s0,ilmo,hyhc,hbc0,go6o,g11c,fdw0,eqqo;obsc,n8sq,jzag,jc54,iozs,i1ug,hep4,grjs,g4eg,fh94,eu3s;ofec,nce6,k2nu,jfii,isd6,i57u,hi2i,gux6,g7ru,fkmi,exh6;oj0c,nfzc,k618,jivw,ivqk,i8l8,hlfw,gyak,gb58,fnzw,f0uk;ommc,njks,k9em,jm9a,iz3y,ibym,hota,h1ny,geim,frda,f47y;oq8c,nn68,kcs0,jpmo,j2hc,ifc0,hs6o,h51c,ghw0,fuqo,f7lc;otuc,nqre,kg54,jszs,j5ug,iip4,hvjs,h8eg,gl94,fy3s,fayg;oxgc,nucu,kjii,jwd6,j97u,im2i,hyx6,hbru,gomi,g1h6,febu;p12c,nxy0,kmvw,jzqk,jcl8,ipfw,i2ak,hf58,grzw,g4uk,fhp8;p4oc,o1jg,kq9a,k33y,jfym,ista,i5ny,hiim,gvda,g87y,fl2m;p8ac,o54w,ktmo,k6hc,jjc0,iw6o,i91c,hlw0,gyqo,gblc,fog0;pbwc,o8q2,kwzs,k9ug,jmp4,izjs,iceg,hp94,h23s,geyg,frt4;pfic,ocbi,l0d6,kd7u,jq2i,j2x6,ifru,hsmi,h5h6,gibu,fv6i;pj4c,ofwo,l3qk,kgl8,jtfw,j6ak,ij58,hvzw,h8uk,glp8,fyjw;pmqc,oji4,l73y,kjym,jwta,j9ny,imim,hzda,hc7y,gp2m,g1xa;pqcc,on3k,lahc,knc0,k06o,jd1c,ipw0,i2qo,hflc,gsg0,g5ao;ptyc,oqoq,ldug,kqp4,k3js,jgeg,it94,i63s,hiyg,gvt4,g8ns;pxkc,oua6,lh7u,ku2i,k6x6,jjru,iwmi,i9h6,hmbu,gz6i,gc16;q16c,oxvc,lkl8,kxfw,kaak,jn58,izzw,icuk,hpp8,h2jw,gfek;q4sc,p1gs,lnym,l0ta,kdny,jqim,j3da,ig7y,ht2m,h5xa,giry;q8ec,p528,lrc0,l46o,kh1c,jtw0,j6qo,ijlc,hwg0,h9ao,gm5c;qc0c,p8ne,lup4,l7js,kkeg,jx94,ja3s,imyg,hzt4,hcns,gpig;qfmc,pc8u,ly2i,lax6,knru,k0mi,jdh6,iqbu,i36i,hg16,gsvu;qj8c,pfu0,m1fw,leak,kr58,k3zw,jguk,itp8,i6jw,hjek,gw98;qodc,pjfg,m4ta,lhny,kuim,k7da,jk7y,ix2m,i9xa,hmry,gzmm;qtn2,pn0w,m86o,ll1c,kxw0,kaqo,jnlc,j0g0,idao,hq5c,h300;qywi,pqm2,mbjs,loeg,l194,ke3s,jqyg,j3t4,igns,htig,h6d4;r468,pu7i,mex6,lrru,l4mi,khh6,jubu,j76i,ik16,hwvu,h9qi;r9fo,pxso,miak,lv58,l7zw,kkuk,jxp8,jajw,inek,i098,hd3w;repe,q1e4,mlny,lyim,lbda,ko7y,k12m,jdxa,iqry,i3mm,hgha;rjyu,q4zk,mp1c,m1w0,leqo,krlc,k4g0,jhao,iu5c,i700,hjuo;rp8k,q8kq,mseg,m594,li3s,kuyg,k7t4,jkns,ixig,iad4,hn7s;rui0,qc66,mvru,m8mi,llh6,kybu,kb6i,jo16,j0vu,idqi,hql6;rzrq,qfrc,mz58,mbzw,louk,l1p8,kejw,jrek,j498,ih3w,htyk;s516,qjcs,n2im,mfda,ls7y,l52m,khxa,jury,j7mm,ikha,hxby;saaw,qoiw,n5w0,miqo,lvlc,l8g0,klao,jy5c,jb00,inuo,i0pc;sfkc,qtri,n994,mm3s,lyyg,lbt4,kons,k1ig,jed4,ir7s,i42g;sku2,qz04,ncmi,mph6,m2bu,lf6i,ks16,k4vu,jhqi,iul6,i7fu;sq3i,r48q,nfzw,msuk,m5p8,lijw,kvek,k898,jl3w,ixyk,iat8;svd8,r9hc,njda,mw7y,m92m,llxa,kyry,kbmm,joha,j1by,ie6m;t0mo,repy,nmqo,mzlc,mcg0,lpao,l25c,kf00,jruo,j4pc,ihk0;t5we,rjyk,nq3s,n2yg,mft4,lsns,l5ig,kid4,jv7s,j82g,ikx4;tb5u,rp76,nth6,n6bu,mj6i,lw16,l8vu,klqi,jyl6,jbfu,ioai;tgfk,rufs,nwuk,n9p8,mmjw,lzek,lc98,kp3w,k1yk,jet8,irnw;tlp0,rzoe,o07y,nd2m,mpxa,m2ry,lfmm,ksha,k5by,ji6m,iv1a;tqyq,s4x0,o3lc,ngg0,mtao,m65c,lj00,kvuo,k8pc,jlk0,iyeo;tw86,sa5m,o6yg,njt4,mwns,m9ig,lmd4,kz7s,kc2g,jox4,j1rs;u1hw,sfe8,oabu,nn6i,n016,mcvu,lpqi,l2l6,kffu,jsai,j556;u6rc,skmu,odp8,nqjw,n3ek,mg98,lt3w,l5yk,kit8,jvnw,j8ik;uc12,spvg,oh2m,ntxa,n6ry,mjmm,lwha,l9by,km6m,jz1a,jbvy;uhai,sv42,okg0,nxao,na5c,mn00,lzuo,lcpc,kpk0,k2eo,jf9c;umk8,t0co,ont4,o0ns,ndig,mqd4,m37s,lg2g,ksx4,k5rs,jimg;urto,t5la,or6i,o416,ngvu,mtqi,m6l6,ljfu,kwai,k956,jlzu;ux3e,tatw,oujw,o7ek,nk98,mx3w,m9yk,lmt8,kznw,kcik,jpd8;v2cu,tg2i,oxxa,oary,nnmm,n0ha,mdby,lq6m,l31a,kfvy,jsqm;v7mk,tlb4,p1ao,oe5c,nr00,n3uo,mgpc,ltk0,l6eo,kj9c,jw40;vcw0,tqjq,p4ns,ohig,nud4,n77s,mk2g,lwx4,l9rs,kmmg,jzh4;vi5q,tvsc,p816,okvu,nxqi,nal6,mnfu,m0ai,ld56,kpzu,k2ui;vnf6,u10y,pbek,oo98,o13w,ndyk,mqt8,m3nw,lgik,ktd8,k67w;vsow,u69k,pery,ormm,o4ha,nhby,mu6m,m71a,ljvy,kwqm,k9la;vxyc,ubi6,pi5c,ov00,o7uo,nkpc,mxk0,maeo,ln9c,l040,kcyo;w382,ugqs,plig,oyd4,ob7s,no2g,n0x4,mdrs,lqmg,l3h4,kgbs;w8hi,ulze,povu,p1qi,oel6,nrfu,n4ai,mh56,ltzu,l6ui,kjp6";
  var AT_10M = [1507400, 1431570, 1200840, 1170840, 1140840, 1110840, 1080840, 1050840, 1020840, 990840, 960840];
  var ROWS = null;
  var STARTS = null;

  function buildTable() {
    if (ROWS) return;
    var parts = TABLE_RAW.split(';');
    ROWS = new Array(parts.length);
    STARTS = new Int32Array(parts.length);
    var start = 1060;
    for (var i = 0; i < parts.length; i++) {
      var toks = parts[i].split(',');
      var row = new Int32Array(11);
      for (var j = 0; j < 11; j++) row[j] = parseInt(toks[j], 36);
      ROWS[i] = row;
      STARTS[i] = start;
      start += (start < 1500 ? 5 : (start < 3000 ? 10 : 20));
    }
  }

  function childDeduction(children) {
    if (children <= 0) return 0;
    if (children === 1) return 20830;
    if (children === 2) return 45830;
    return 45830 + (children - 2) * 33330;
  }

  // 월 과세급여(원), 공제대상가족 수(본인 포함), 8~20세 자녀 수 -> 월 근로소득세(원)
  function withholdingTax(taxableMonthly, family, children) {
    buildTable();
    if (taxableMonthly <= 0) return 0;
    var fam = Math.floor(family);
    if (fam < 1) fam = 1;
    var col = Math.min(fam, 11) - 1;
    var tax;

    if (taxableMonthly >= 10000000) {
      var t10 = AT_10M[col];
      var x = taxableMonthly;
      if (x <= 14000000) tax = t10 + (x - 10000000) * 0.98 * 0.35 + 25000;
      else if (x <= 28000000) tax = t10 + 1397000 + (x - 14000000) * 0.98 * 0.38;
      else if (x <= 30000000) tax = t10 + 6610600 + (x - 28000000) * 0.98 * 0.40;
      else if (x <= 45000000) tax = t10 + 7394600 + (x - 30000000) * 0.40;
      else if (x <= 87000000) tax = t10 + 13394600 + (x - 45000000) * 0.42;
      else tax = t10 + 31034600 + (x - 87000000) * 0.45;
      tax = Math.floor(tax / 10) * 10;
    } else if (taxableMonthly < 1060000) {
      tax = 0;
    } else {
      // 이진 탐색: STARTS[idx] * 1000 <= taxableMonthly 인 마지막 행
      var lo = 0, hi = STARTS.length - 1, idx = 0;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (STARTS[mid] * 1000 <= taxableMonthly) { idx = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      tax = ROWS[idx][col];
      if (fam > 11) {
        var t11 = ROWS[idx][10];
        var t10b = ROWS[idx][9];
        tax = Math.max(0, t11 - (t10b - t11) * (fam - 11));
      }
    }

    tax = tax - childDeduction(children);
    return Math.max(0, tax);
  }

  // ---------- 도우미 ----------
  function floor10(n) { return Math.floor(n / 10 + 1e-6) * 10; }
  function floor1000(n) { return Math.floor(n / 1000 + 1e-9) * 1000; }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtWonShort(n) {
    n = Math.round(n || 0);
    if (Math.abs(n) >= 100000000) {
      return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억 원';
    }
    if (Math.abs(n) >= 10000) {
      return Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
    }
    return n.toLocaleString('ko-KR') + '원';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    if (!isFinite(v) || v < 0) v = 0;
    if (el.max && v > parseFloat(el.max)) v = parseFloat(el.max);
    return v;
  }

  // ---------- 2026년 요율 상수 ----------
  var RATE = {
    np: 0.0475,              // 국민연금 근로자 4.75% (2026년 총 9.5%)
    npLow: 410000,           // 기준소득월액 하한 (2026.7~2027.6)
    npHigh: 6590000,         // 기준소득월액 상한 (2026.7~2027.6)
    hi: 0.03595,             // 건강보험 근로자 3.595% (2026년 총 7.19%)
    hiLow: 10080,            // 보수월액보험료 근로자 부담 하한 (2026년)
    hiHigh: 4591740,         // 보수월액보험료 근로자 부담 상한 (2026년)
    ltRatio: 0.9448 / 7.19,  // 장기요양: 건강보험료 × 13.14% (2026년 0.9448%)
    ei: 0.009                // 고용보험 실업급여 근로자 0.9% (2026년 총 1.8%)
  };

  // ---------- 계산 ----------
  function compute(st) {
    var warnings = [];
    var monthlyGross = st.mode === 'annual' ? Math.round(st.amount / 12) : Math.round(st.amount);
    var nonTax = Math.min(st.nonTaxMonthly || 0, monthlyGross);
    var monthlyTaxable = Math.max(0, monthlyGross - nonTax);

    if (monthlyGross <= 0) {
      return {
        mode: st.mode, monthlyGross: 0, monthlyTaxable: 0, nonTax: 0,
        family: st.family, children: st.children,
        npBase: 0, np: 0, hiBase: 0, hi: 0, lt: 0, ei: 0,
        incomeTax: 0, localTax: 0, insuranceTotal: 0, taxTotal: 0,
        totalDeduction: 0, netMonthly: 0, netAnnual: 0, annualGross: 0,
        annualDeduction: 0, deductionRate: 0, taxRate: 0, warnings: warnings
      };
    }

    if ((st.nonTaxMonthly || 0) > monthlyGross) {
      warnings.push('비과세액이 월 급여보다 커서 월 급여 전액을 비과세로 처리했습니다.');
    }

    // 국민연금: 기준소득월액(천 원 미만 절사)을 하한·상한 사이로 맞춘 뒤 4.75%
    var npBase = Math.min(Math.max(floor1000(monthlyTaxable), RATE.npLow), RATE.npHigh);
    var np = floor10(npBase * RATE.np);

    // 건강보험: 보수월액(과세 월급여) × 3.595%, 하한·상한 적용
    var hiBase = monthlyTaxable;
    var hiRaw = hiBase * RATE.hi;
    var hi = Math.min(Math.max(floor10(hiRaw), RATE.hiLow), RATE.hiHigh);

    // 장기요양보험: 근로자 건강보험료 × (0.9448 / 7.19)
    var lt = floor10(hi * RATE.ltRatio);

    // 고용보험(실업급여): 과세 월급여 × 0.9%
    var ei = floor10(monthlyTaxable * RATE.ei);

    // 근로소득세: 2026년 간이세액표 + 자녀 공제
    var incomeTax = withholdingTax(monthlyTaxable, st.family, st.children);
    // 지방소득세: 소득세의 10% (원 단위 절사)
    var localTax = Math.floor(incomeTax * 0.1);

    var insuranceTotal = np + hi + lt + ei;
    var taxTotal = incomeTax + localTax;
    var totalDeduction = insuranceTotal + taxTotal;
    var netMonthly = monthlyGross - totalDeduction;

    if (monthlyTaxable > 0 && monthlyTaxable < 1060000) {
      warnings.push('과세 월급여가 106만 원 미만이라 근로소득세는 0원으로 계산했습니다.');
    }
    if (monthlyTaxable * 1 > 0 && floor1000(monthlyTaxable) > RATE.npHigh) {
      warnings.push('국민연금은 기준소득월액 상한(월 659만 원)까지만 부과되어 보험료가 더 늘지 않습니다.');
    }
    if (monthlyTaxable > RATE.hiHigh / RATE.hi) {
      warnings.push('건강보험료는 보수월액보험료 상한(근로자 월 4,591,740원)이 적용됩니다.');
    }
    if (monthlyTaxable >= 10000000) {
      warnings.push('월 과세급여 1,000만 원 초과 구간은 간이세액표의 초과 계산식을 적용한 근사치입니다.');
    }
    if (monthlyGross > 0 && netMonthly < 0) {
      warnings.push('공제액이 월 급여를 넘어 실수령액이 0원 미만으로 계산되었습니다. 입력값을 확인해 주세요.');
      netMonthly = 0;
    }

    var annualGross = monthlyGross * 12;
    var annualDeduction = totalDeduction * 12;
    var netAnnual = netMonthly * 12;

    return {
      mode: st.mode,
      monthlyGross: monthlyGross,
      monthlyTaxable: monthlyTaxable,
      nonTax: nonTax,
      family: st.family,
      children: st.children,
      npBase: npBase, np: np,
      hiBase: hiBase, hi: hi,
      lt: lt, ei: ei,
      incomeTax: incomeTax, localTax: localTax,
      insuranceTotal: insuranceTotal, taxTotal: taxTotal,
      totalDeduction: totalDeduction,
      netMonthly: netMonthly,
      netAnnual: netAnnual,
      annualGross: annualGross,
      annualDeduction: annualDeduction,
      deductionRate: monthlyGross > 0 ? (totalDeduction / monthlyGross) * 100 : 0,
      taxRate: monthlyGross > 0 ? (taxTotal / monthlyGross) * 100 : 0,
      warnings: warnings
    };
  }

  // ---------- 상태 읽기 ----------
  var mode = 'annual';

  function readState() {
    var amount = num('amount') * W;
    return {
      mode: mode,
      amount: amount,
      nonTaxMonthly: num('nonTax') * W,
      family: Math.max(1, Math.floor(num('family') || 1)),
      children: Math.max(0, Math.floor(num('children') || 0))
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls) {
    var zero = Math.round(value) === 0;
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' + (zero ? ' zero' : '') + '">' + fmtWon(value) + '</td></tr>';
  }

  function barRow(label, value, total, cls) {
    var share = total > 0 ? (value / total) * 100 : 0;
    var width = Math.max(0, Math.min(100, share));
    return '<div class="bar-row' + (cls ? ' ' + cls : '') + '">' +
      '<span class="bar-label">' + esc(label) + '</span>' +
      '<span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:' + width.toFixed(1) + '%"></span></span>' +
      '<span class="bar-amount">' + esc(fmtWon(value)) + '<small>총 공제 ' + share.toFixed(1) + '%</small></span>' +
      '</div>';
  }

  function render() {
    var st = readState();
    var r = compute(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    if (r.monthlyGross <= 0) {
      mainAmount.textContent = '0원';
      mainSub.textContent = '연봉 또는 월급을 입력하면 예상 월 실수령액이 바로 계산됩니다.';
    } else {
      mainAmount.textContent = fmtWon(r.netMonthly);
      mainSub.innerHTML = '세전 월급여 ' + esc(fmtWon(r.monthlyGross)) + ' − 공제 합계 ' + esc(fmtWon(r.totalDeduction)) +
        ' <br>연 실수령액 약 ' + esc(fmtWon(r.netAnnual));
    }

    $('statNetAnnual').textContent = r.monthlyGross > 0 ? fmtWon(r.netAnnual) : '0원';
    $('statTotalDeduction').textContent = r.monthlyGross > 0 ? fmtWon(r.totalDeduction) : '0원';
    $('statDeductRate').textContent = r.monthlyGross > 0 ? r.deductionRate.toFixed(1) + '%' : '0%';

    // 공제 항목별 바 차트
    var bars = $('deductBars');
    if (r.monthlyGross > 0) {
      var total = r.totalDeduction;
      var bh = '';
      bh += barRow('국민연금', r.np, total);
      bh += barRow('건강보험', r.hi, total);
      bh += barRow('장기요양', r.lt, total);
      bh += barRow('고용보험', r.ei, total);
      bh += barRow('근로소득세', r.incomeTax, total, 'tax');
      bh += barRow('지방소득세', r.localTax, total, 'tax');
      bars.innerHTML = bh;
    } else {
      bars.innerHTML = '<p class="bars-empty">급여를 입력하면 공제 항목별 금액과 비율이 막대로 표시됩니다.</p>';
    }

    // 상세 내역
    var h = '';
    if (r.monthlyGross > 0) {
      h += '<tr class="section-row"><td colspan="2">4대보험 (근로자 부담)</td></tr>';
      h += row('국민연금 — 기준소득월액 ' + fmtWon(r.npBase) + ' × 4.75%', r.np);
      h += row('건강보험 — 보수월액 ' + fmtWon(r.hiBase) + ' × 3.595%', r.hi);
      h += row('장기요양보험 — 건강보험료 × 13.14%', r.lt);
      h += row('고용보험 — 과세 월급여 × 0.9%', r.ei);
      h += row('4대보험 소계', r.insuranceTotal, 'total');
      h += '<tr class="section-row"><td colspan="2">세금</td></tr>';
      h += row('근로소득세 — 간이세액표 (가족 ' + st.family + '명' + (st.children > 0 ? ', 자녀 ' + st.children + '명' : '') + ')', r.incomeTax);
      h += row('지방소득세 — 소득세 × 10%', r.localTax);
      h += row('세금 소계', r.taxTotal, 'total');
      h += '<tr class="section-row"><td colspan="2">월 실수령액</td></tr>';
      h += row('월 공제 합계 (4대보험 + 세금)', r.totalDeduction, 'total');
      h += row('월 실수령액 (세전 ' + fmtWon(r.monthlyGross) + ' − ' + fmtWon(r.totalDeduction) + ')', r.netMonthly, 'total');
      h += row('연 공제 합계 (× 12개월)', r.annualDeduction);
      h += row('연 실수령액 (× 12개월)', r.netAnnual, 'total');
    } else {
      h += '<tr><td colspan="2" class="zero">값을 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 입력 방식 (연봉/월급) ----------
  function setMode(newMode, convert) {
    if (newMode !== 'annual' && newMode !== 'monthly') return;
    var amountEl = $('amount');
    var cur = parseFloat(String(amountEl.value).replace(/,/g, ''));
    if (convert && isFinite(cur) && cur > 0 && newMode !== mode) {
      var converted = newMode === 'monthly' ? cur / 12 : cur * 12;
      amountEl.value = String(Math.round(converted * 10) / 10);
    }
    mode = newMode;
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var labelEl = $('amountLabel');
    var hintEl = $('amountHint');
    if (labelEl) labelEl.textContent = mode === 'annual' ? '연봉 (세전 연간 총액)' : '월급 (세전 월 총액)';
    if (hintEl) {
      hintEl.textContent = mode === 'annual'
        ? '연봉 6,000만 원이면 6000을 입력하세요. 12개월로 나눠 월 기준으로 계산합니다.'
        : '매달 받는 세전 월급 총액(비과세 포함)을 입력하세요. 예: 500만 원이면 500.';
    }
    amountEl.setAttribute('placeholder', mode === 'annual' ? '예: 6000' : '예: 500');
    render();
  }

  // ---------- 초기화/예시 ----------
  var EXAMPLE = { mode: 'annual', amount: 6000, nonTax: 20, family: 3, children: 1 };

  function applyValues(v) {
    setMode(v.mode, false);
    $('amount').value = v.amount;
    $('nonTax').value = v.nonTax;
    $('family').value = v.family;
    $('children').value = v.children;
    render();
  }

  function init() {
    if (!$('calcForm')) return;
    buildTable();

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode'), true); });
    });
    document.querySelectorAll('.preset-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        $('nonTax').value = b.getAttribute('data-value');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      document.querySelectorAll('input[type="number"]').forEach(function (el) { el.value = ''; });
      $('family').value = 1;
      $('children').value = 0;
      setMode('annual', false);
      render();
    });

    setMode('annual', false);
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compute: compute,
      withholdingTax: withholdingTax,
      childDeduction: childDeduction,
      RATE: RATE,
      buildTable: buildTable
    };
  }
})();
