using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
//using OxyPlot;
//using OxyPlot.Axes;
//using OxyPlot.Series;
using NOVAS_Wrapper;
using MathNet.Numerics;
using LiveCharts.Wpf;
using LiveCharts.Defaults;
using LiveCharts;

namespace AstroSchedulerDotNET
{
    public partial class Form1 : Form
    {
        //string PATH_PYTHON3_EXE = @"C:\Anaconda3\python.exe";
        double LATITUDE = 34.4242969;
        double LONGITUDE = -119.8932443;
        double UTC_OFFSET = -8;
        double MOON_MAX_ALT = 0;
        double SUN_MAX_ALT = -5;
        double OBJECT_MIN_ALT = 7;

        int MAX_NUM_WEEKS = 53;
        DateTime firstSunday;

        List<Tuple<double, string, string>> allData;

        public delegate void AddToGraphDelegate(DateTime thisDate, double thisValue);
        public delegate void MakeAltitudeGraphDelegate(double[] times, double[] sunAlt, double[] moonAlt, double[] objectAlt);

        ChartValues<HeatPoint> heatMapValues;
        //ChartValues<double> altitudeMapValues;

        public Form1()
        {
            InitializeComponent();

            dtpStart.Value = DateTime.Now;
            dtpEnd.Value = DateTime.Now.AddDays(30);
            txtObject.Text = "m15";

            ccHeatMap.DataTooltip = null;
        }

        private void makeHeatMap(DateTime startDate, DateTime endDate)
        {
            //pvCalendarHeat.Model = null;
            // Set up the dates
            // Find the first Sunday
            firstSunday = startDate.AddDays(-1*((int)startDate.DayOfWeek));
            if (endDate.Subtract(firstSunday).TotalDays > (7*MAX_NUM_WEEKS - 1))
            {
                endDate = startDate.AddDays(7 * MAX_NUM_WEEKS - 1);
            }
            int numWeeks = (int) Math.Ceiling(endDate.Subtract(firstSunday).TotalDays / 7);
            List<string> weekList = new List<string>();
            for (int i = 0; i < numWeeks; i++)
            {
                weekList.Add((i + 1).ToString());
            }

            ccHeatMap.AxisY[0] = new LiveCharts.Wpf.Axis
            {
                Labels = new[]
                {
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday"
                }
            };

            ccHeatMap.AxisX[0] = new LiveCharts.Wpf.Axis
            {
                LabelsRotation = -15,
                Labels = weekList.ToArray()
            };

            heatMapValues = new ChartValues<HeatPoint>();

            ccHeatMap.Series.Clear();
            ccHeatMap.Series.Add(new HeatSeries {
                Values = heatMapValues,
                DataLabels = true
            });
        }

        private void makeAltitudeGraph(double[] times, double[] sunAlt, double[] moonAlt, double[] objectAlt)
        {
            if (ccAltitude.InvokeRequired)
            {
                MakeAltitudeGraphDelegate d = new MakeAltitudeGraphDelegate(makeAltitudeGraph);
                this.Invoke(d, new object[] { times, sunAlt, moonAlt, objectAlt });
            }
            else
            {
                ccAltitude.AxisX.Clear();
                ccAltitude.AxisY.Clear();
                ccAltitude.AxisX.Add(new Axis());
                ccAltitude.AxisY.Add(new Axis());

                ccAltitude.Series.Clear();
                ccAltitude.Series.Add(new LineSeries
                {
                    Values = new ChartValues<double>(sunAlt),
                    Title = "Sun",
                    PointGeometry = null
                });
                ccAltitude.Series.Add(new LineSeries
                {
                    Values = new ChartValues<double>(moonAlt),
                    Title = "Moon",
                    PointGeometry = null
                });
                ccAltitude.Series.Add(new LineSeries
                {
                    Values = new ChartValues<double>(objectAlt),
                    Title = "Object",
                    PointGeometry = null
                });
            }
        }

        private void btnStart_Click(object sender, EventArgs e)
        {
            makeHeatMap(dtpStart.Value,dtpEnd.Value);
            backgroundWorker1.RunWorkerAsync();
        }

        private void AddToGraph(DateTime thisDate, double thisValue)
        {
            //if (pvCalendarHeat.InvokeRequired)
            if (ccHeatMap.InvokeRequired)
            {
                AddToGraphDelegate d = new AddToGraphDelegate(AddToGraph);
                this.Invoke(d, new object[] { thisDate, thisValue });
            }
            else
            {
                //HeatMapSeries tempMap = (HeatMapSeries) pvCalendarHeat.Model.Series[0];
                int weekDayAsNum = (int) (thisDate.Subtract(firstSunday).TotalDays % 7);
                int weekNum = (int)Math.Floor(thisDate.Subtract(firstSunday).TotalDays / 7);
                //tempMap.Data[weekNum, weekDayAsNum] = thisValue;
                //pvCalendarHeat.Refresh();
                heatMapValues.Add(new HeatPoint(weekNum, weekDayAsNum, thisValue));
            }
        }

        private Tuple<double, string, string> getHoursViewable(DateTime thisDate, string thisObject)
        {
            //ProcessStartInfo start = new ProcessStartInfo();

            //start.FileName = PATH_PYTHON3_EXE; //full path to python.exe
            //                                   //start.FileName = @"C:\Windows\system32\cmd.exe";
            //                                   //start.Arguments = string.Format("{0} {1} {2} {3}", @"C:\Users\J1035\Documents\Python27\GiveX_python\test.py", "123456789", "603628982592000186162", 20.00);
            //                                   // evaluateDay(thisDate,thisLat,thisLong,thisObject,thisUTCOffset,thisObjectMinAlt,thisMoonMaxAlt,thisSunMaxAlt)
            //                                   //C:\Anaconda3\python.exe "C:\Users\halle\Documents\GitHub\Astro_Scheduler_CLS.py" "2/23/2019 11:05PM" 34.4242969 -119.8932443 M31 -8 10 5 -5
            //string theseArguments = string.Format("\"{0}\" {1} {2} \"{3}\" {4} {5} {6} {7}", thisDate.ToString("MM/dd/yyyy h:mmtt"), LATITUDE, LONGITUDE, thisObject, UTC_OFFSET, OBJECT_MIN_ALT, MOON_MAX_ALT, SUN_MAX_ALT);
            //start.Arguments = string.Format(" \"{0}\" {1}", @"C:\Users\halle\Documents\GitHub\Astro_Scheduler_CLS.py", theseArguments);

            //start.UseShellExecute = false;
            //start.RedirectStandardOutput = true;
            //try
            //{
            //    using (Process process = Process.Start(start))
            //    {
            //        process.WaitForExit(5000);
            //        using (StreamReader reader = process.StandardOutput)
            //        {
            //            string[] splitOutput = reader.ReadToEnd().Split(',');
            //            Tuple<double, string, string> output = new Tuple<double, string, string>(Convert.ToDouble(splitOutput[0]), splitOutput[1], splitOutput[2]);
            //            return output;
            //        }
            //    }
            //}
            //catch
            //{
            //    return new Tuple<double, string, string> ( 0, "-", "-" );
            //}
            DateTime newDate = new DateTime(thisDate.Year, thisDate.Month, thisDate.Day, 12, 0, 0, 0);
            double[] newDateArray = NOVAS_Funcs.getJulianTime(newDate, UTC_OFFSET);
            NOVAS_Funcs.surface_location thisLocation = new NOVAS_Funcs.surface_location(LATITUDE, LONGITUDE, 0);
            NOVAS_Funcs.celestial_object thisCelObject = new NOVAS_Funcs.celestial_object();
            int error = thisCelObject.getJ2000Info(thisObject);

            double[] allTimes = MathNet.Numerics.Generate.LinearRange(0, 1 / 96.0, 1);
            double[] altAzCelObject;
            double[] altAzMoon;
            double[] altAzSun;
            List<double> altObjectList = new List<double>();
            List<double> altSunList = new List<double>();
            List<double> altMoonList = new List<double>();
            double numHoursVisible = 0;
            foreach(double thisFracTime in allTimes)
            {
                altAzCelObject = NOVAS_Funcs.getStarAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisCelObject, thisLocation);
                altAzMoon = NOVAS_Funcs.getMoonAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisLocation);
                altAzSun = NOVAS_Funcs.getSunAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisLocation);

                altObjectList.Add(altAzCelObject[0]);
                altMoonList.Add(altAzMoon[0]);
                altSunList.Add(altAzSun[0]);

                if ((altAzCelObject[0] > OBJECT_MIN_ALT) & (altAzSun[0] < SUN_MAX_ALT) & (altAzMoon[0] < MOON_MAX_ALT))
                {
                    numHoursVisible += 0.25;
                }
            }

            //makeAltitudeGraph(allTimes, altSunList.ToArray(), altMoonList.ToArray(), altObjectList.ToArray());

            return new Tuple<double, string, string>(numHoursVisible, "-", "-");
        }

        private void backgroundWorker1_DoWork(object sender, DoWorkEventArgs e)
        {
            DateTime thisDate = dtpStart.Value;
            int count = 1;
            allData = new List<Tuple<double, string, string>>();
            while ((thisDate < dtpEnd.Value) & (count < 365))
            {
                Tuple<double, string, string> tempOutput = getHoursViewable(thisDate, txtObject.Text);
                allData.Add(tempOutput);
                AddToGraph(thisDate, tempOutput.Item1);

                thisDate = thisDate.AddDays(1);
                count++;
            }
        }

        private void ccLive_DataClick(object sender, ChartPoint p)
        {
            DateTime tempDate = firstSunday.AddDays((p.X * 7) + p.Y);
            double[] newDateArray = NOVAS_Funcs.getJulianTime(tempDate, UTC_OFFSET);
            List<double> altObjectList = new List<double>();
            List<double> altSunList = new List<double>();
            List<double> altMoonList = new List<double>();
            double[] allTimes = MathNet.Numerics.Generate.LinearRange(0, 1 / 96.0, 1);
            NOVAS_Funcs.surface_location thisLocation = new NOVAS_Funcs.surface_location(LATITUDE, LONGITUDE, 0);
            NOVAS_Funcs.celestial_object thisCelObject = new NOVAS_Funcs.celestial_object();
            int error = thisCelObject.getJ2000Info(txtObject.Text);
            double[] altAzCelObject;
            double[] altAzMoon;
            double[] altAzSun;
            foreach (double thisFracTime in allTimes)
            {
                altAzCelObject = NOVAS_Funcs.getStarAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisCelObject, thisLocation);
                altAzMoon = NOVAS_Funcs.getMoonAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisLocation);
                altAzSun = NOVAS_Funcs.getSunAltAzi(newDateArray[0] + thisFracTime, newDateArray[1], thisLocation);

                altObjectList.Add(altAzCelObject[0]);
                altMoonList.Add(altAzMoon[0]);
                altSunList.Add(altAzSun[0]);
            }

            makeAltitudeGraph(allTimes, altSunList.ToArray(), altMoonList.ToArray(), altObjectList.ToArray());
            //MessageBox.Show(string.Format("X={0},Y={1}\nWeight=", chartPoint.X, chartPoint.Y, chartPoint.Weight));
        }
    }
}
