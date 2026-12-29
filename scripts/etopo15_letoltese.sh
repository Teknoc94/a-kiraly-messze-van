#!/bin/zsh
# A tábla kivágata az ETOPO 2022 15 ívmásodperces rácsából (NOAA, közkincs): zsh scripts/etopo15_letoltese.sh célmappa. A meglévő fájlt kihagyja.
B=https://www.ngdc.noaa.gov/thredds/dodsC/global/ETOPO2022/15s/15s_surface_elev_netcdf; mkdir -p $1
g(){ [ -s $1/$2.dods ] || curl -sf -g -A asset-fetch/1.0 -o $1/$2.dods "$B/ETOPO_2022_v1_15s_$2_surface.nc.dods?z%5B$3%5D%5B$4%5D"; }
for t in "N45E000 2640:1:3599 2160:1:3599" "N60E000 0:1:1919 2160:1:3599" "N45E015 2640:1:3599 0:1:3599" "N60E015 0:1:1919 0:1:3599" "N45E030 2640:1:3599 0:1:959" "N60E030 0:1:1919 0:1:959"; do g $1 ${=t}; done
