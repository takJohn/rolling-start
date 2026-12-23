// Linear light colours along the tunnel, in metres from the entrance.
// Shared by the tiled lining, asphalt and the player's glass.
export const tunnelPalette = `
  vec3 tunnelTint(float metres){
    if(metres<380.){
      vec3 cool=mix(vec3(.48,.92,1.),vec3(.065,.18,1.),smoothstep(28.,134.,metres));
      cool=mix(cool,vec3(.035,1.,.62),smoothstep(170.,280.,metres));
      return mix(cool,vec3(.015,.74,1.),smoothstep(310.,380.,metres));
    }
    metres-=380.;
    vec3 hue=mix(vec3(.015,.74,1.),vec3(.19,.075,1.),smoothstep(66.,158.,metres));
    hue=mix(hue,vec3(.69,.045,1.),smoothstep(189.,286.,metres));
    hue=mix(hue,vec3(1.,.036,.23),smoothstep(329.,427.,metres));
    return mix(hue,vec3(1.,.48,.075),smoothstep(470.,573.,metres));
  }
`;
