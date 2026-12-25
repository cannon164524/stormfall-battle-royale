shader_type spatial;
render_mode unshaded, blend_mix;
uniform bool scope;
uniform sampler2D image : filter_linear;
varying vec3 pupil;
void vertex(){
    pupil = -MODELVIEW_MATRIX[3].xyz * mat3(MODELVIEW_MATRIX);
}
void fragment(){
    vec2 p = UV*2.0-1.0;
    vec2 shift = vec2(pupil.x,-pupil.y)/.04;
    float d = scope ? length(p) : max(abs(p.x),abs(p.y));
    if(d>1.0) discard;
    ALBEDO = vec3(.028,.035,.057);
    ALPHA = 1.0;
    if(d<.88){
        if(scope){
            float light = (1.0-smoothstep(.7,1.0,length(p+shift*2.7))) * smoothstep(.05,.13,pupil.z) * (1.0-smoothstep(.36,.55,pupil.z));
            vec3 field = texture(image,UV).rgb;
            if(min(abs(p.x),abs(p.y))<.012) field = vec3(.01);
            if(length(p)<.027) field = vec3(1.0,.04,.02);
            ALBEDO = mix(ALBEDO,field,light);
        } else {
            float dot_dist = length(p-shift)/max(.1,pupil.z);
            bool mark = dot_dist<.17 || abs(dot_dist-.65)<.055;
            ALBEDO = mark ? vec3(1.0,.03,.01) : vec3(.16,.66,.84);
            ALPHA = mark ? 1.0 : .09;
        }
    }
}
