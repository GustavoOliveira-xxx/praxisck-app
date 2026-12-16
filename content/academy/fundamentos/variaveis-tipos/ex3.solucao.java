import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int total = sc.nextInt();
        int horas = total / 3600;            // divisão inteira
        int minutos = (total % 3600) / 60;   // o resto das horas, em minutos
        int segundos = total % 60;           // o que sobra
        System.out.println(horas + " h " + minutos + " min " + segundos + " s");
    }
}
